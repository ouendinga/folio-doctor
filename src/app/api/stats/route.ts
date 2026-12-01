import { NextResponse } from 'next/server';
import { getStore } from '@/lib/store';

// Número de webs distintas con algún análisis en el historial (la portada lo
// enseña). Sin base de datos, 0: la portada entonces no enseña nada.
export const dynamic = 'force-dynamic';

export function GET() {
  let portfolios = 0;
  try {
    portfolios = getStore()?.countPortfolios() ?? 0;
  } catch (e) {
    console.error('[FolioDoctor] /api/stats:', e);
  }
  return NextResponse.json({ portfolios }, { headers: { 'Cache-Control': 'public, max-age=60' } });
}
