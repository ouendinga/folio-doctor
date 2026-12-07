// Peticiones a direcciones que escribe el usuario, sin convertir el servidor en
// un cliente HTTP a las órdenes de un tercero (SSRF).
//
// - Solo http/https y puertos de web.
// - TODAS las IP a las que resuelve el nombre deben ser públicas: un nombre que
//   resuelve a una pública y a una interna es el ataque, no una casualidad.
// - La comprobación se hace en el `lookup` de la propia conexión: se conecta a la
//   IP que se acaba de validar, sin hueco para un DNS que responda distinto la
//   segunda vez (DNS rebinding).
// - Las redirecciones no se siguen solas: cada salto se valida de nuevo.
// Sin excepciones "para desarrollo": se prueba contra webs públicas.

import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import type { LookupFunction } from 'node:net';

const BLOCKED = new net.BlockList();
for (const [addr, prefix] of [
  ['0.0.0.0', 8], // "esta red"
  ['10.0.0.0', 8],
  ['100.64.0.0', 10], // CGNAT
  ['127.0.0.0', 8],
  ['169.254.0.0', 16], // enlace local: aquí viven los metadatos de la nube
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4], // multidifusión
  ['240.0.0.0', 4], // reservada y difusión
] as const) {
  BLOCKED.addSubnet(addr, prefix, 'ipv4');
}
for (const [addr, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96], // NAT64: lleva una IPv4 dentro
  ['100::', 64],
  ['2001:db8::', 32],
  ['fc00::', 7], // privadas IPv6
  ['fe80::', 10], // enlace local IPv6
  ['ff00::', 8],
] as const) {
  BLOCKED.addSubnet(addr, prefix, 'ipv6');
}

export function isPublicAddress(ip: string): boolean {
  const family = net.isIP(ip);
  if (!family) return false;
  if (family === 6) {
    // IPv4 mapeada (::ffff:127.0.0.1): se juzga la IPv4 de dentro.
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
    if (mapped) return isPublicAddress(mapped[1]);
    return !BLOCKED.check(ip, 'ipv6');
  }
  return !BLOCKED.check(ip, 'ipv4');
}

const ALLOWED_PORTS = new Set(['', '80', '443', '8080', '8443']);

export class UnsafeUrlError extends Error {}

export function checkUrlShape(raw: string): URL {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new UnsafeUrlError('Dirección no válida');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new UnsafeUrlError('Solo se analizan direcciones http o https');
  if (!ALLOWED_PORTS.has(u.port)) throw new UnsafeUrlError('Puerto no permitido');
  if (u.username || u.password) throw new UnsafeUrlError('La dirección no puede llevar usuario ni contraseña');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && !isPublicAddress(host)) throw new UnsafeUrlError('Esa dirección es de una red privada');
  if (/^(localhost|.*\.localhost|.*\.local|.*\.internal)$/i.test(host)) throw new UnsafeUrlError('Esa dirección es de una red privada');
  return u;
}

// "tuportafolio.dev" → "https://tuportafolio.dev"
export function normalizeTargetUrl(input: string): URL {
  let s = String(input || '').trim();
  // Sin esquema se supone https; con otro esquema (ftp://, file://) se deja para que checkUrlShape lo rechace.
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  return checkUrlShape(s);
}

// Resuelve y exige que TODAS las direcciones sean públicas. Se usa como
// `lookup` de la conexión: la IP validada es la IP a la que se conecta.
export const safeLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { all: true, family: options.family ?? 0 }, (err, addresses) => {
    if (err) return callback(err, '', 4);
    const list = addresses as dns.LookupAddress[];
    if (!list.length || list.some((a) => !isPublicAddress(a.address))) {
      return callback(new UnsafeUrlError(`«${hostname}» resuelve a una red privada`), '', 4);
    }
    if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

export async function assertPublicHost(url: URL): Promise<void> {
  await new Promise<void>((resolve, reject) =>
    safeLookup(url.hostname.replace(/^\[|\]$/g, ''), {}, (err) => (err ? reject(err) : resolve())),
  );
}

export interface SafeResponse {
  url: string; // la final, tras redirecciones
  status: number;
  contentType: string;
  body: string;
  truncated: boolean;
  etag?: string; // validadores del servidor, si los da (para la huella de la página)
  lastModified?: string;
}

interface SafeGetOptions {
  maxBytes?: number;
  timeoutMs?: number;
  maxRedirects?: number;
  method?: 'GET' | 'HEAD';
  userAgent?: string;
}

function requestOnce(url: URL, opts: Required<SafeGetOptions>): Promise<SafeResponse & { location?: string }> {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === 'https:' ? https : http;
    const req = lib.request(
      url,
      {
        method: opts.method,
        lookup: safeLookup,
        headers: {
          'User-Agent': opts.userAgent,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
          'Accept-Language': 'es,en;q=0.8',
        },
        timeout: opts.timeoutMs,
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const location = res.headers.location;
        const contentType = String(res.headers['content-type'] || '');
        const etag = res.headers.etag ? String(res.headers.etag) : undefined;
        const lastModified = res.headers['last-modified'] ? String(res.headers['last-modified']) : undefined;
        if (opts.method === 'HEAD' || (status >= 300 && status < 400)) {
          res.resume();
          return resolve({ url: url.toString(), status, contentType, body: '', truncated: false, location, etag, lastModified });
        }
        const chunks: Buffer[] = [];
        let size = 0;
        let truncated = false;
        res.on('data', (c: Buffer) => {
          if (size >= opts.maxBytes) {
            truncated = true;
            res.destroy();
            return;
          }
          chunks.push(c);
          size += c.length;
        });
        const done = () => resolve({ url: url.toString(), status, contentType, body: Buffer.concat(chunks).subarray(0, opts.maxBytes).toString('utf8'), truncated, etag, lastModified });
        res.on('end', done);
        res.on('close', done);
        res.on('error', reject);
      },
    );
    req.on('timeout', () => req.destroy(new Error('Tiempo de espera agotado')));
    req.on('error', reject);
    req.end();
  });
}

export async function safeGet(raw: string, options: SafeGetOptions = {}): Promise<SafeResponse> {
  const opts: Required<SafeGetOptions> = {
    maxBytes: options.maxBytes ?? 2_000_000,
    timeoutMs: options.timeoutMs ?? 10_000,
    maxRedirects: options.maxRedirects ?? 3,
    method: options.method ?? 'GET',
    userAgent: options.userAgent ?? 'Mozilla/5.0 (compatible; FolioDoctor/1.0; +https://foliodoctor.alvarosolis.dev)',
  };
  let url = checkUrlShape(raw);
  for (let hop = 0; hop <= opts.maxRedirects; hop++) {
    const res = await requestOnce(url, opts);
    if (res.location && res.status >= 300 && res.status < 400) {
      // Cada salto se valida como si fuera la primera dirección.
      url = checkUrlShape(new URL(res.location, url).toString());
      continue;
    }
    return res;
  }
  throw new Error('Demasiadas redirecciones');
}
