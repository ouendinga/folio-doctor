// Lee una página para el análisis de perfil SIN navegador: descarga el HTML y
// saca el texto y los enlaces. Así el perfil funciona aunque Chromium no
// arranque y no espera a las pruebas de la web.
//
// Si la web se pinta con JavaScript (una SPA devuelve un HTML casi vacío), se
// intenta con navegador; si tampoco hay, se dice: la página se leyó «a medias».

import { safeGet } from './safeUrl.ts';
import type { LinkLike } from './profile.ts';

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', ccedil: 'ç',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', Uuml: 'Ü', Ccedil: 'Ç',
  agrave: 'à', egrave: 'è', ograve: 'ò', iexcl: '¡', iquest: '¿', laquo: '«', raquo: '»', middot: '·',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', euro: '€', copy: '©',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return NAMED[e] ?? m;
  });
}

const BLOCK = /<\/?(p|div|br|li|ul|ol|h[1-6]|section|article|header|footer|nav|main|aside|tr|td|th|table|blockquote|pre|figure|figcaption|dt|dd|hr|form|label|button)\b[^>]*>/gi;

export interface PageContent {
  text: string;
  links: LinkLike[];
  title: string | null;
  description: string | null;
  // URL de sus scripts y hojas de estilo: los nombres con hash de un build
  // cambian en cada publicación, así que delatan una versión nueva (fingerprint.ts).
  assets?: string[];
}

// Direcciones de scripts y estilos del HTML sin tocar (antes de quitar <script>).
function assetUrls(html: string, baseUrl: string): string[] {
  const out = new Set<string>();
  const add = (raw: string | undefined) => {
    if (!raw) return;
    try {
      out.add(new URL(decodeEntities(raw.trim()), baseUrl).toString());
    } catch {
      /* dirección rota: no cuenta */
    }
  };
  for (const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*("([^"]*)"|'([^']*)')/gi)) add(m[2] ?? m[3]);
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    if (!/\brel\s*=\s*["']?(stylesheet|modulepreload)/i.test(m[0])) continue;
    const h = /\bhref\s*=\s*("([^"]*)"|'([^']*)')/i.exec(m[0]);
    add(h?.[2] ?? h?.[3]);
  }
  return [...out].sort();
}

export function declaredProfiles(html: string, baseUrl: string): string[] {
  const out: string[] = [];
  const add = (raw: unknown) => {
    if (typeof raw !== 'string') return;
    try {
      const u = new URL(decodeEntities(raw.trim()), baseUrl);
      if (u.protocol === 'https:' || u.protocol === 'http:') out.push(u.toString());
    } catch {
      /* dirección rota: no cuenta */
    }
  };
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (o: unknown): void => {
        if (Array.isArray(o)) return o.forEach(walk);
        if (!o || typeof o !== 'object') return;
        const r = o as Record<string, unknown>;
        if (r.sameAs) ([] as unknown[]).concat(r.sameAs).forEach(add);
        Object.values(r).forEach(walk);
      };
      walk(JSON.parse(m[1]));
    } catch {
      /* JSON-LD roto: se ignora */
    }
  }
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    if (!/\brel\s*=\s*["']?[^"'>]*\bme\b/i.test(m[0])) continue;
    const h = /\bhref\s*=\s*("([^"]*)"|'([^']*)')/i.exec(m[0]);
    add(h?.[2] ?? h?.[3]);
  }
  return [...new Set(out)];
}

// HTML → texto legible y enlaces. Puro: se prueba con `node --test`.
export function htmlToPage(html: string, baseUrl: string): PageContent {
  const assets = assetUrls(html.replace(/<!--[\s\S]*?-->/g, ''), baseUrl);
  const clean = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1\s*>/gi, '');

  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(clean)?.[1];
  const description =
    /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(clean)?.[1] ??
    /<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i.exec(clean)?.[1];

  const links: LinkLike[] = [];
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;
  for (let m: RegExpExecArray | null; (m = re.exec(clean)); ) {
    const href = /\bhref\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(m[1]);
    const raw = decodeEntities((href?.[2] ?? href?.[3] ?? href?.[4] ?? '').trim());
    if (!raw || raw.startsWith('javascript:')) continue;
    let url = raw;
    if (!/^(mailto|tel):/i.test(raw) && !raw.startsWith('#')) {
      try {
        url = new URL(raw, baseUrl).toString();
      } catch {
        continue;
      }
    }
    const label = /\b(aria-label|title)\s*=\s*["']([^"']*)["']/i.exec(m[1])?.[2] ?? '';
    const text = decodeEntities(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim() || decodeEntities(label);
    links.push({ url, text });
  }

  // Perfiles declarados aparte del texto: JSON-LD («sameAs») y <link rel="me">. Muchas webs ponen así su
  // GitHub y su LinkedIn, y el icono enlazado a veces lo pinta JavaScript.
  for (const url of declaredProfiles(html, baseUrl)) if (!links.some((l) => l.url === url)) links.push({ url, text: '' });

  const body = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(clean)?.[1] ?? clean;
  const text = decodeEntities(body.replace(BLOCK, '\n').replace(/<[^>]+>/g, ' '))
    .split('\n')
    .map((l) => l.replace(/[ \t ]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');

  return {
    text,
    links,
    title: title ? decodeEntities(title).trim() : null,
    description: description ? decodeEntities(description).trim() : null,
    assets,
  };
}

export interface PageRead extends PageContent {
  via: 'html' | 'navegador' | 'ninguno';
  ok: boolean; // se pudo leer algo con sustancia
  reason?: string;
  status?: number; // código HTTP de la página (el del navegador si se leyó con él)
  etag?: string;
  lastModified?: string;
  // Solo si se leyó con navegador: el texto del HTML sin pintar. El del navegador
  // puede cambiar de una lectura a otra aunque la página no haya cambiado (una
  // animación que escribe letra a letra, medido el 01-12-2026), y la huella
  // (fingerprint.ts) se apoya en este, más los ficheros del build.
  htmlText?: string;
}

// Menos de esto en el cuerpo y suponemos que la página se pinta con JavaScript.
const THIN = 200;

export async function readPage(url: string): Promise<PageRead> {
  let fromHtml: PageContent | null = null;
  let reason: string | undefined;
  let validators: { etag?: string; lastModified?: string } = {};
  let status: number | undefined;
  try {
    const res = await safeGet(url, { maxBytes: 2_000_000, timeoutMs: 10_000 });
    status = res.status;
    if (res.status >= 400) reason = `La web respondió ${res.status}`;
    else if (!/html|xml|text\/plain/i.test(res.contentType)) reason = `No es una página (${res.contentType || 'sin tipo'})`;
    else {
      fromHtml = htmlToPage(res.body, res.url);
      validators = { etag: res.etag, lastModified: res.lastModified };
    }
  } catch (e) {
    reason = e instanceof Error ? e.message : 'No se pudo descargar la página';
  }

  if (fromHtml && fromHtml.text.length >= THIN) return { ...fromHtml, ...validators, status, via: 'html', ok: true };

  // Una página que no existe no se abre con el navegador: su 404 «bonita» (con menú y pie) parecería un
  // portfolio y se analizaría (07-12-2026).
  if (status === 404 || status === 410) return { text: '', links: [], title: null, description: null, via: 'ninguno', ok: false, status, reason };

  // SPA, protección contra robots o error: probar con navegador si lo hay (en el VPS sí; sin él, se dice).
  const { readPageInBrowser } = await import('./scraper.ts');
  const fromBrowser = await readPageInBrowser(url);
  // Lo del navegador vale aunque sea poco si es más que lo del HTML: una web que casi solo tiene iconos
  // (rajxryan.vercel.app: 128 caracteres y 15 enlaces, entre ellos GitHub y LinkedIn) o que el HTML no
  // deja leer (certificado incompleto, demasiadas redirecciones). Antes se tiraba por no llegar a 200.
  if (fromBrowser && fromBrowser.status < 400) {
    const htmlChars = fromHtml?.text.length ?? 0;
    const better =
      fromBrowser.text.length >= THIN || fromBrowser.text.length > htmlChars || fromBrowser.links.length > (fromHtml?.links.length ?? 0);
    if (better && (fromBrowser.text.length > 0 || fromBrowser.links.length > 0)) {
      const { status: browserStatus, ...read } = fromBrowser;
      return {
        ...read,
        title: fromHtml?.title ?? null,
        description: fromHtml?.description ?? null,
        assets: fromHtml?.assets,
        ...validators,
        status: browserStatus,
        htmlText: fromHtml?.text ?? '',
        via: 'navegador',
        ok: true,
        reason: fromBrowser.text.length < THIN ? 'La web casi no tiene texto: se ha leído lo que hay.' : undefined,
      };
    }
  }
  if (fromBrowser && fromBrowser.status >= 400) {
    status = fromBrowser.status;
    reason = `La web respondió ${status}`;
  }

  if (fromHtml) {
    return {
      ...fromHtml,
      ...validators,
      status,
      via: 'html',
      ok: fromHtml.text.length > 0 || !!fromHtml.description,
      reason: 'La página se pinta con JavaScript y no se ha podido abrir con el navegador: solo se ha leído una parte.',
    };
  }
  return { text: '', links: [], title: null, description: null, via: 'ninguno', ok: false, status, reason };
}
