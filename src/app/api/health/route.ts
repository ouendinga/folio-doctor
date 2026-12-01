// Para la comprobación de salud de Coolify y del vigía: contesta si el servidor
// atiende. No abre el navegador (sería caro cada 30 s); eso lo mide el despliegue.
import { browserSlots } from '@/lib/browserSlots';

export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json({ ok: true, browsers: browserSlots.stats() }, { headers: { 'Cache-Control': 'no-store' } });
}
