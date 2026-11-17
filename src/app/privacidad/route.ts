import { PRIVACIDAD, respuestaLegal } from '@/lib/legal';

export const dynamic = 'force-static';

export async function GET() {
  return respuestaLegal(PRIVACIDAD);
}
