// Huella de una página: dice si ha cambiado desde la última vez sin repetir el
// análisis. Pura. Lleva el texto visible, los enlaces y las URL de scripts y
// estilos (los nombres con hash de un build cambian en cada publicación, así
// que se nota también en webs que se pintan con JavaScript) y, si el servidor
// los dio en la misma petición, ETag y Last-Modified (pageCheck.ts NO los pasa:
// GitHub Pages da validadores distintos según el nodo que responda y la misma
// página parecía haber cambiado en cada lectura).

import { createHash } from 'node:crypto';

export interface FingerprintInput {
  text: string;
  links: { url: string; text?: string }[];
  assets?: string[];
  etag?: string;
  lastModified?: string;
}

// Cuentas atrás y relojes («Termina en 0d 06h 10m», «12:34:56») cambian cada
// minuto sin que la página haya cambiado: medido el 01-12-2026 con midu.dev, que
// tenía una oferta con cuenta atrás y daba una huella distinta en cada lectura.
const VOLATILE = /\b\d{1,3}\s?(?:d|h|m|s|min|seg|mins|segs)\b|\b\d{1,2}:\d{2}(?::\d{2})?\b/gi;
const norm = (s: string) => s.replace(VOLATILE, '#').replace(/\s+/g, ' ').trim().toLowerCase();

export function fingerprintOf(p: FingerprintInput): string {
  const h = createHash('sha256');
  const part = (label: string, value: string) => h.update(`${label}\n${value}\n`);
  part('text', norm(p.text));
  part('links', [...new Set(p.links.map((l) => l.url))].sort().join('\n'));
  part('assets', [...new Set(p.assets ?? [])].sort().join('\n'));
  part('etag', (p.etag ?? '').replace(/^W\//, ''));
  part('modified', p.lastModified ?? '');
  return h.digest('hex');
}
