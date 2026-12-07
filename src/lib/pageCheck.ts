// Lectura única de la página para tres usos: el filtro «¿es un portfolio?», la
// huella y el perfil. /api/check la hace; las rutas de análisis la reaprovechan
// si es de hace menos de 2 minutos, para no leer la misma página tres veces.
// Solo en memoria, y nada de lo leído se guarda.

import { readPage, type PageRead } from './pageReader.ts';
import { checkAddress, checkPortfolio, unreadableVerdict, type PortfolioVerdict } from './portfolioCheck.ts';
import { fingerprintOf } from './fingerprint.ts';

export interface Checked {
  verdict: PortfolioVerdict;
  fingerprint: string | null; // null si no se pudo leer la página: sin huella no se reaprovecha nada
  page: PageRead | null; // null si el veredicto salió de la dirección y no se leyó
}

export const CHECK_KEEP_MS = 2 * 60_000;

interface Entry {
  promise: Promise<Checked>;
  doneAt: number | null;
}
const KEY = Symbol.for('foliodoctor.pagecheck');
function store(): Map<string, Entry> {
  const g = globalThis as unknown as Record<symbol, Map<string, Entry> | undefined>;
  return (g[KEY] ??= new Map());
}

async function read(url: string): Promise<Checked> {
  const byAddress = checkAddress(url);
  if (byAddress) return { verdict: byAddress, fingerprint: null, page: null };
  const page = await readPage(url);
  // Lo que no se pudo leer no se analiza (404, caída, PDF…): se dice por qué.
  const verdict = unreadableVerdict(page) ?? checkPortfolio({ url, text: page.text, title: page.title, description: page.description, links: page.links });
  // Sin lectura útil no hay huella: se deja pasar (ante la duda) pero sin memoria.
  const fingerprint = page.ok ? fingerprintOf({ text: page.via === 'navegador' ? (page.htmlText ?? '') : page.text, links: page.links, assets: page.assets }) : null;
  return { verdict, fingerprint, page };
}

export function getCheck(url: string, now = Date.now, keepMs = CHECK_KEEP_MS): Promise<Checked> {
  const map = store();
  for (const [k, e] of map) if (e.doneAt != null && now() - e.doneAt > keepMs) map.delete(k);
  const hit = map.get(url);
  if (hit) return hit.promise;
  const entry: Entry = { promise: Promise.resolve(null as unknown as Checked), doneAt: null };
  entry.promise = read(url).then(
    (c) => {
      // Una lectura fallida no se recuerda: el siguiente intento vuelve a probar.
      if (c.page && !c.page.ok) map.delete(url);
      else entry.doneAt = now();
      return c;
    },
    (e) => {
      map.delete(url);
      throw e;
    },
  );
  map.set(url, entry);
  return entry.promise;
}

export function _resetChecks() {
  store().clear();
}
