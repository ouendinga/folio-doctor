// Plazos de la memoria de informes y la regla de cuándo se reaprovecha uno.
// Puro. Los plazos están también escritos en /privacidad (src/lib/legal.ts):
// tests/memory.test.ts compara el texto con estas constantes, así que cambiar
// una sin cambiar la otra rompe la prueba.

export const REPORT_KEEP_DAYS = 7; // informe completo de la web
export const HISTORY_KEEP_DAYS = 365; // historial, solo números
export const PROFILE_KEEP_HOURS = 24; // perfil: GitHub cambia por su lado
export const REANALYZE_AFTER_MINUTES = 60; // «Volver a analizar» sin cambios, por web

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export const REPORT_KEEP_MS = REPORT_KEEP_DAYS * DAY;
export const HISTORY_KEEP_MS = HISTORY_KEEP_DAYS * DAY;
export const PROFILE_KEEP_MS = PROFILE_KEEP_HOURS * HOUR;
export const REANALYZE_AFTER_MS = REANALYZE_AFTER_MINUTES * MIN;

export interface Saved {
  fingerprint: string;
  at: number; // ms de cuando se hizo ese análisis
}

export type Part = 'web' | 'profile';

export interface Decision {
  reuse: boolean;
  // Cuándo se podrá volver a analizar una página que no ha cambiado (ms); null si ya se puede.
  retryAt: number | null;
  // La página es la misma que cuando se guardó el informe.
  unchanged: boolean;
}

// ¿Se enseña el informe guardado o se analiza de nuevo?
//  - otra huella → se analiza siempre (la página cambió);
//  - misma huella y dentro de su plazo → se reaprovecha;
//  - «Volver a analizar» (force) con la misma huella solo una vez por hora y web.
export function decide(saved: Saved | null, fingerprint: string, now: number, part: Part, force = false): Decision {
  if (!saved) return { reuse: false, retryAt: null, unchanged: false };
  const unchanged = saved.fingerprint === fingerprint;
  if (!unchanged) return { reuse: false, retryAt: null, unchanged: false };
  const keep = part === 'web' ? REPORT_KEEP_MS : PROFILE_KEEP_MS;
  if (now - saved.at >= keep) return { reuse: false, retryAt: null, unchanged: true };
  const free = saved.at + REANALYZE_AFTER_MS;
  const retryAt = now >= free ? null : free;
  if (force && retryAt === null) return { reuse: false, retryAt: null, unchanged: true };
  return { reuse: true, retryAt, unchanged: true };
}
