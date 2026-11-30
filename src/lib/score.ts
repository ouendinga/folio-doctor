// Puntuación de la web. Pura, para poder probarla.
import type { LighthouseResult } from './types.ts';

export interface WebScoreInput {
  lighthouse: LighthouseResult;
  scraperRan: boolean;
  brokenLinks: number;
  smallButtons: number;
  consoleErrors: number;
}

// Sin Lighthouse no hay base sobre la que restar: null, no un número inventado.
// Sin navegador, se queda en la media de Lighthouse y la interfaz avisa de que
// faltan las pruebas de interacción.
export function computeWebScore(i: WebScoreInput): number | null {
  if (i.lighthouse.measured === false) return null;
  const lh = i.lighthouse;
  const avg = (lh.performance + lh.accessibility + lh.bestPractices + lh.seo) / 4;
  if (!i.scraperRan) return Math.round(avg);
  const deductions =
    Math.min(i.brokenLinks * 5, 20) + Math.min(i.smallButtons * 10, 30) + Math.min(i.consoleErrors * 5, 20);
  return Math.max(0, Math.round(avg - deductions));
}
