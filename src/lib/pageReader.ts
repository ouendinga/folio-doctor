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
}

// HTML → texto legible y enlaces. Puro: se prueba con `node --test`.
export function htmlToPage(html: string, baseUrl: string): PageContent {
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
  };
}

export interface PageRead extends PageContent {
  via: 'html' | 'navegador' | 'ninguno';
  ok: boolean; // se pudo leer algo con sustancia
  reason?: string;
}

// Menos de esto en el cuerpo y suponemos que la página se pinta con JavaScript.
const THIN = 200;

export async function readPage(url: string): Promise<PageRead> {
  let fromHtml: PageContent | null = null;
  let reason: string | undefined;
  try {
    const res = await safeGet(url, { maxBytes: 2_000_000, timeoutMs: 10_000 });
    if (res.status >= 400) reason = `La web respondió ${res.status}`;
    else if (!/html|xml|text\/plain/i.test(res.contentType)) reason = `No es una página (${res.contentType || 'sin tipo'})`;
    else fromHtml = htmlToPage(res.body, res.url);
  } catch (e) {
    reason = e instanceof Error ? e.message : 'No se pudo descargar la página';
  }

  if (fromHtml && fromHtml.text.length >= THIN) return { ...fromHtml, via: 'html', ok: true };

  // SPA o error: probar con navegador si lo hay (en el VPS sí; sin él, se dice).
  const { readPageInBrowser } = await import('./scraper.ts');
  const fromBrowser = await readPageInBrowser(url);
  if (fromBrowser && fromBrowser.text.length >= THIN) {
    return { ...fromBrowser, title: fromHtml?.title ?? null, description: fromHtml?.description ?? null, via: 'navegador', ok: true };
  }

  if (fromHtml) {
    return {
      ...fromHtml,
      via: 'html',
      ok: fromHtml.text.length > 0 || !!fromHtml.description,
      reason: 'La página se pinta con JavaScript y aquí no hay navegador: solo se ha podido leer una parte.',
    };
  }
  return { text: '', links: [], title: null, description: null, via: 'ninguno', ok: false, reason };
}
