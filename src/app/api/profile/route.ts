import { NextRequest, NextResponse } from 'next/server';
import { track } from '@/lib/lifecycle';
import { getCheck } from '@/lib/pageCheck';
import { runProfile } from '@/lib/memory';
import { assertPublicHost, normalizeTargetUrl, UnsafeUrlError } from '@/lib/safeUrl';
import { readPage, type PageRead } from '@/lib/pageReader';
import { runProfileAudit } from '@/lib/profileAudit';

// Flujo del perfil: corre en paralelo con /api/audit, sin esperar al navegador
// ni a PageSpeed. Lee la página como HTML, mira GitHub y valida lo que propone
// el modelo. El informe se recuerda 24 h (src/lib/memory.ts): ver /privacidad.
// Envuelta en track(): el apagado ordenado del relevo espera a que termine.
export function POST(req: NextRequest) {
  return track(() => handle(req));
}

async function handle(req: NextRequest) {
  try {
    const { url, github, force } = await req.json();
    if (!url) return NextResponse.json({ error: 'Falta el parámetro url' }, { status: 400 });

    let targetUrl: string;
    try {
      const u = normalizeTargetUrl(url);
      await assertPublicHost(u);
      targetUrl = u.toString();
    } catch (e) {
      const msg = e instanceof UnsafeUrlError ? e.message : 'No se encuentra esa dirección';
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const githubInput = typeof github === 'string' ? github.trim() || null : null;
    const check = await getCheck(targetUrl);
    if (!check.verdict.portfolio) {
      return NextResponse.json({ error: check.verdict.reason, platform: check.verdict.platform }, { status: 422 });
    }

    // Mismo reparto que la web: un reintento se engancha al análisis en curso.
    const result = await runProfile(targetUrl, githubInput, check.fingerprint, force === true, () => profileFor(targetUrl, githubInput, check.page));
    return NextResponse.json(result);
  } catch (error: unknown) {
    console.error('[FolioDoctor] Error en el análisis de perfil:', error);
    return NextResponse.json({ error: 'No se pudo analizar el perfil' }, { status: 500 });
  }
}

async function profileFor(targetUrl: string, githubInput: string | null, read: PageRead | null) {
  const page = read ?? (await readPage(targetUrl));
  // El modelo recibe también título y descripción: en una web que se pinta con
  // JavaScript a veces es lo único que hay. Van al final para no confundir la
  // comprobación de "lo primero que se lee".
  const extra = [page.title && `Título: ${page.title}`, page.description && `Descripción: ${page.description}`].filter(Boolean).join('\n');
  const pageText = extra ? `${page.text}\n${extra}` : page.text;
  const profile = await runProfileAudit({ targetUrl, pageText, links: page.links, scraperRan: page.ok, githubInput });
  return { ...profile, page: { via: page.via, ok: page.ok, chars: page.text.length, reason: page.reason } };
}
