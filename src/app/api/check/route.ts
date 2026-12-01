import { NextRequest, NextResponse } from 'next/server';
import { track } from '@/lib/lifecycle';
import { assertPublicHost, normalizeTargetUrl, UnsafeUrlError } from '@/lib/safeUrl';
import { getCheck } from '@/lib/pageCheck';
import { getStore, urlKey } from '@/lib/store';
import { decide } from '@/lib/memoryPolicy';

// Paso previo a cualquier análisis: lee la página UNA vez, decide si es un
// portfolio (src/lib/portfolioCheck.ts), calcula su huella y dice si hay un
// informe guardado. No gasta navegador ni PageSpeed ni modelo. El resultado de
// la lectura se queda 2 minutos en memoria para que /api/audit y /api/profile
// no vuelvan a leer la página.
export function POST(req: NextRequest) {
  return track(() => handle(req));
}

async function handle(req: NextRequest) {
  try {
    const { url } = await req.json();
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

    const check = await getCheck(targetUrl);
    const { portfolio, reason, platform } = check.verdict;
    if (!portfolio) return NextResponse.json({ portfolio, reason, platform });

    // ¿Hay un informe guardado de esta web y sigue valiendo?
    let saved: { analyzedAt: string; unchanged: boolean; retryAt: string | null } | null = null;
    try {
      const rec = check.fingerprint ? getStore()?.getWeb(urlKey(targetUrl)) : null;
      if (rec && check.fingerprint) {
        const d = decide(rec, check.fingerprint, Date.now(), 'web');
        if (d.reuse) saved = { analyzedAt: new Date(rec.at).toISOString(), unchanged: true, retryAt: d.retryAt ? new Date(d.retryAt).toISOString() : null };
      }
    } catch (e) {
      console.error('[FolioDoctor] /api/check sin memoria:', e);
    }
    return NextResponse.json({ portfolio, reason, saved });
  } catch (error: unknown) {
    console.error('[FolioDoctor] Error en la comprobación previa:', error);
    return NextResponse.json({ error: 'No se pudo comprobar la dirección' }, { status: 500 });
  }
}
