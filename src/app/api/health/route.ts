// Para la comprobación de salud de Coolify y del vigía: contesta si el servidor
// atiende. No abre el navegador (sería caro cada 2 s); eso lo mide el despliegue.
// En el apagado ordenado da 503 a propósito: así Docker lo marca enfermo y
// Traefik deja de mandarle peticiones (src/lib/lifecycle.ts).
import { browserSlots } from '@/lib/browserSlots';
import { inflight, isDraining } from '@/lib/lifecycle';

export const dynamic = 'force-dynamic';

export function GET() {
  const draining = isDraining();
  return Response.json(
    { ok: !draining, draining, inflight: inflight(), browsers: browserSlots.stats() },
    { status: draining ? 503 : 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
