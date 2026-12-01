import { NextRequest, NextResponse } from 'next/server';
import { track } from '@/lib/lifecycle';
import { getCheck } from '@/lib/pageCheck';
import { runWeb } from '@/lib/memory';
import crypto from 'crypto';
import { runScraper } from '@/lib/scraper';
import { fetchLighthouseScores } from '@/lib/lighthouse';
import { generateAdvisorAdvice } from '@/lib/advisor';
import { computeWebScore } from '@/lib/score';
import { AuditReport } from '@/lib/types';
import { assertPublicHost, normalizeTargetUrl, UnsafeUrlError } from '@/lib/safeUrl';

// Envuelta en track(): el apagado ordenado del relevo espera a que termine.
export function POST(req: NextRequest) {
  return track(() => handle(req));
}

async function handle(req: NextRequest) {
  try {
    const { url, force } = await req.json();

    if (!url) {
      return NextResponse.json({ error: 'Falta el parámetro url' }, { status: 400 });
    }

    // La dirección la escribe el usuario: nada de redes privadas (SSRF).
    let targetUrl: string;
    try {
      const u = normalizeTargetUrl(url);
      await assertPublicHost(u);
      targetUrl = u.toString();
    } catch (e) {
      const msg = e instanceof UnsafeUrlError ? e.message : 'No se encuentra esa dirección';
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    // El filtro se vuelve a aplicar aquí: el navegador no es de fiar. Reaprovecha
    // la lectura de /api/check si es de hace menos de 2 minutos.
    const check = await getCheck(targetUrl);
    if (!check.verdict.portfolio) {
      return NextResponse.json({ error: check.verdict.reason, platform: check.verdict.platform }, { status: 422 });
    }

    // Misma huella y dentro de plazo: se enseña el informe guardado (src/lib/memory.ts).
    // Si el navegador reintenta (la red del equipo cambió a mitad), se engancha
    // al mismo análisis en vez de empezar otro: ver src/lib/shared.ts.
    const report = await runWeb(targetUrl, check.fingerprint, force === true, () => auditWeb(targetUrl));
    return NextResponse.json(report);
  } catch (error: unknown) {
    console.error('[FolioDoctor] Error crítico en la auditoría:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Error interno del servidor en la auditoría' }, { status: 500 });
  }
}

async function auditWeb(targetUrl: string): Promise<AuditReport> {
  console.log(`[FolioDoctor] Iniciando auditoría clínica para: ${targetUrl}`);

  // Solo la web, como siempre. El perfil va por su lado (/api/profile), en
  // paralelo desde el navegador, para no esperar el uno al otro.
  const [scraperResult, lighthouseResult] = await Promise.all([
    runScraper(targetUrl),
    fetchLighthouseScores(targetUrl),
  ]);

  // Request AI Advice
  const advice = await generateAdvisorAdvice(
    targetUrl,
    lighthouseResult,
    scraperResult.links,
    scraperResult.buttons,
    scraperResult.consoleErrors,
    scraperResult.pageText
  );

  const brokenLinksCount = scraperResult.links.filter(l => !l.ok).length;
  const brokenButtonsCount = scraperResult.buttons.filter(b => !b.isClickableAreaOk).length;

  const overallScore = computeWebScore({
    lighthouse: lighthouseResult,
    scraperRan: scraperResult.ran,
    brokenLinks: brokenLinksCount,
    smallButtons: brokenButtonsCount,
    consoleErrors: scraperResult.consoleErrors.length,
  });

  // Create consolidated report
  const id = crypto.randomUUID();
  const report: AuditReport = {
    id,
    url: targetUrl,
    timestamp: new Date().toISOString(),
    lighthouse: lighthouseResult,
    links: {
      total: scraperResult.links.length,
      broken: brokenLinksCount,
      items: scraperResult.links,
    },
    buttons: {
      total: scraperResult.buttons.length,
      broken: brokenButtonsCount,
      items: scraperResult.buttons,
    },
    consoleErrors: scraperResult.consoleErrors,
    screenshots: scraperResult.screenshots,
    advice,
    overallScore,
    scraperRan: scraperResult.ran,
  };

  console.log(`[FolioDoctor] Auditoría completada con éxito. ID: ${id}, Puntuación: ${overallScore}`);
  return report;
}
