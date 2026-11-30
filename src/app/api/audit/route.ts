import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { runScraper } from '@/lib/scraper';
import { fetchLighthouseScores } from '@/lib/lighthouse';
import { generateAdvisorAdvice } from '@/lib/advisor';
import { runProfileAudit } from '@/lib/profileAudit';
import { computeWebScore } from '@/lib/score';
import { AuditReport } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const { url, github } = await req.json();

    if (!url) {
      return NextResponse.json({ error: 'Falta el parámetro url' }, { status: 400 });
    }

    // Normalize URL
    let targetUrl = url.trim();
    if (!/^https?:\/\//i.test(targetUrl)) {
      targetUrl = `https://${targetUrl}`;
    }

    try {
      new URL(targetUrl);
    } catch {
      return NextResponse.json({ error: 'URL inválida' }, { status: 400 });
    }

    console.log(`[FolioDoctor] Iniciando auditoría clínica para: ${targetUrl}`);

    // PageSpeed es lo más lento: arranca ya y se espera al final.
    const lighthousePromise = fetchLighthouseScores(targetUrl);
    const scraperResult = await runScraper(targetUrl);

    // Con el texto y los enlaces de la página, el perfil (GitHub + modelo)
    // corre mientras PageSpeed termina.
    const [lighthouseResult, profile] = await Promise.all([
      lighthousePromise,
      runProfileAudit({
        targetUrl,
        pageText: scraperResult.pageText,
        links: scraperResult.links,
        scraperRan: scraperResult.ran,
        githubInput: typeof github === 'string' ? github : null,
      }),
    ]);

    // Request AI Advice
    const advice = await generateAdvisorAdvice(
      targetUrl,
      lighthouseResult,
      scraperResult.links,
      scraperResult.buttons,
      scraperResult.consoleErrors,
      scraperResult.pageText,
      profile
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
      profile,
    };

    // Copia en disco (best-effort) SIN la parte de perfil: nombre, ciudad y
    // experiencia de una persona no hace falta guardarlos para nada.
    try {
      const reportsDir = path.join(process.cwd(), 'src', 'data', 'reports');
      if (!fs.existsSync(reportsDir)) {
        fs.mkdirSync(reportsDir, { recursive: true });
      }
      const { profile: _omit, ...stored } = report;
      void _omit;

      fs.writeFileSync(
        path.join(reportsDir, `${id}.json`),
        JSON.stringify(stored, null, 2),
        'utf-8'
      );
    } catch (fsError) {
      console.warn('[FolioDoctor] No se pudo guardar el reporte en disco:', fsError);
    }

    console.log(`[FolioDoctor] Auditoría completada con éxito. ID: ${id}, Puntuación: ${overallScore}`);

    return NextResponse.json(report);
  } catch (error: unknown) {
    console.error('[FolioDoctor] Error crítico en la auditoría:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Error interno del servidor en la auditoría' }, { status: 500 });
  }
}
