// Evolución entre análisis y las líneas de fecha del informe. Puro: también
// corre en el navegador.
import type { Memory, PreviousNumbers } from './types.ts';

const pad = (n: number) => String(n).padStart(2, '0');

// «01-12»
export function fmtDay(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}`;
}

// «01-12 a las 16:43»
export function fmtDayTime(iso: string): string {
  const d = new Date(iso);
  return `${fmtDay(iso)} a las ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// «Análisis del 01-12 a las 16:43 · la página no ha cambiado desde entonces»
export function memoryLine(m: Memory): string {
  const base = `Análisis del ${fmtDayTime(m.analyzedAt)}`;
  return m.reused && m.unchanged ? `${base} · la página no ha cambiado desde entonces` : base;
}

export interface CurrentNumbers {
  webScore?: number | null;
  brokenLinks?: number | null;
  profileScore?: number | null;
}

// «Desde el 12-11: web 65 → 80 · perfil 72 → 91 · enlaces rotos 3 → 0».
// Solo se compara lo que se midió las dos veces; si nada cambió, no hay línea.
export function evolutionLine(prev: PreviousNumbers[], cur: CurrentNumbers): string | null {
  const pick = (k: 'webScore' | 'brokenLinks' | 'profileScore') => prev.find((p) => p[k] != null);
  const pairs: { label: string; from: number; to: number; at: string }[] = [];
  for (const [key, label] of [
    ['webScore', 'web'],
    ['profileScore', 'perfil'],
    ['brokenLinks', 'enlaces rotos'],
  ] as const) {
    const p = pick(key);
    const to = cur[key];
    if (p && p[key] != null && to != null) pairs.push({ label, from: p[key] as number, to, at: p.at });
  }
  if (!pairs.length || pairs.every((p) => p.from === p.to)) return null;
  const since = pairs.map((p) => p.at).sort()[0];
  return `Desde el ${fmtDay(since)}: ${pairs.map((p) => `${p.label} ${p.from} → ${p.to}`).join(' · ')}`;
}

// Cuándo estará disponible «Volver a analizar»; null si ya se puede.
export function retryText(m: Memory | undefined, now = Date.now()): string | null {
  if (!m?.retryAt || Date.parse(m.retryAt) <= now) return null;
  const d = new Date(m.retryAt);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
