// Formatos en castellano para cifras. Puros.
export const fmtEur = (n: number | null | undefined) => (n == null ? '—' : `${Math.round(n).toLocaleString('es-ES')} €`);
export const fmtPct = (n: number | null | undefined, digits = 1) =>
  n == null ? '—' : `${n.toLocaleString('es-ES', { maximumFractionDigits: digits })} %`;
export const fmtX = (n: number | null | undefined) =>
  n == null ? '—' : `${n.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`;

// "45k", "45.000", "45000 €", "45,5k" → 45000 / 45500. Lo que no sea un número, null.
export function parseSalary(input: string): number | null {
  let s = input.toLowerCase().replace(/€|eur(os)?|\s/g, '');
  if (!s) return null;
  const thousands = /(k|mil)$/.test(s);
  s = s.replace(/(k|mil)$/, '');
  let n: number;
  if (thousands) n = 1000 * parseFloat(s.replace(',', '.'));
  else {
    if (!/^\d[\d.,]*$/.test(s)) return null;
    n = Number(s.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'));
  }
  return Number.isFinite(n) && n >= 1000 && n <= 1_000_000 ? Math.round(n) : null;
}
