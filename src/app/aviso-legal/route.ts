import { AVISO_LEGAL, respuestaLegal } from '@/lib/legal';

export const dynamic = 'force-static';

export async function GET() {
  return respuestaLegal(AVISO_LEGAL);
}
