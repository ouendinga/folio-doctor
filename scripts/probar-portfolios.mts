// Banco de pruebas con webs REALES: pasa cada dirección por el mismo camino que
// la app (filtro → lectura → perfil con GitHub y la IA) y lo compara con una
// referencia independiente: la página pintada en un Chromium de verdad, de la que
// se sacan los enlaces a GitHub y LinkedIn que ve una persona. Así se ve si la app
// «encuentra los datos» o se los deja por el camino.
//
//   node scripts/probar-portfolios.mts <lista.txt> [salida.jsonl]
//
// La lista: una dirección por línea, con «| sí», «| no» o «| ?» (¿debe pasar el
// filtro?) y, opcional, «| nota». Líneas con # se ignoran. Lee las claves de
// .env.local (sin imprimirlas). Sin GITHUB_TOKEN, GitHub deja 60 consultas/hora.
// Espacia: 3 webs a la vez como mucho y cada web se lee una vez por camino.
import { chromium, type Browser } from 'playwright';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { getCheck } from '../src/lib/pageCheck.ts';
import { runProfileAudit } from '../src/lib/profileAudit.ts';
import { githubUserFromLinks } from '../src/lib/github.ts';

try {
  process.loadEnvFile('.env.local');
} catch {
  /* sin .env.local: sin IA ni PageSpeed */
}

const [listFile, outFile = 'probar-portfolios.jsonl'] = process.argv.slice(2);
if (!listFile) {
  console.error('Uso: node scripts/probar-portfolios.mts <lista.txt> [salida.jsonl]');
  process.exit(1);
}
const entries = readFileSync(listFile, 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => {
    const [url, expect = '?', note = ''] = l.split('|').map((s) => s.trim());
    return { url, expect: expect === 'sí' || expect === 'si' ? true : expect === 'no' ? false : null, note };
  });

// Referencia: la página pintada (JS incluido), como la ve una persona.
async function oracle(browser: Browser, url: string) {
  const ctx = await browser.newContext({ locale: 'es-ES', userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36' });
  const page = await ctx.newPage();
  try {
    // Un corte de red del equipo (ERR_NETWORK_CHANGED) no es un fallo de la web: se reintenta.
    let res = null;
    for (let i = 0; ; i++) {
      try {
        res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25_000 });
        break;
      } catch (e) {
        if (i >= 2 || !/ERR_NETWORK_CHANGED|ERR_CONNECTION_RESET/.test(String(e))) throw e;
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
    await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => {});
    const data = await page.evaluate(() => {
      const hrefs = [...document.querySelectorAll('a[href]')].map((a) => (a as HTMLAnchorElement).href);
      const sameAs: string[] = [];
      for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
        try {
          const walk = (o: unknown): void => {
            if (Array.isArray(o)) return o.forEach(walk);
            if (o && typeof o === 'object') {
              const r = o as Record<string, unknown>;
              if (r.sameAs) sameAs.push(...([] as string[]).concat(r.sameAs as string[]));
              Object.values(r).forEach(walk);
            }
          };
          walk(JSON.parse(s.textContent || ''));
        } catch {
          /* JSON-LD roto */
        }
      }
      const relMe = [...document.querySelectorAll('link[rel~="me"]')].map((l) => (l as HTMLLinkElement).href);
      return { hrefs, sameAs, relMe, chars: document.body?.innerText.length ?? 0, finalUrl: location.href, title: document.title };
    });
    const all = [...data.hrefs, ...data.sameAs, ...data.relMe];
    return {
      status: res?.status() ?? null,
      chars: data.chars,
      finalUrl: data.finalUrl,
      title: data.title.slice(0, 80),
      github: githubUserFromLinks(data.hrefs),
      githubAnywhere: githubUserFromLinks(all),
      githubUsers: [...new Set(all.map((h) => /^https?:\/\/(www\.)?github\.com\/([A-Za-z0-9-]+)/.exec(h)?.[2]?.toLowerCase()).filter(Boolean))].slice(0, 6),
      linkedin: data.hrefs.some((h) => /linkedin\.com\/in\//i.test(h)),
      linkedinAnywhere: all.some((h) => /linkedin\.com\/in\//i.test(h)),
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message.split('\n')[0].slice(0, 160) : String(e) };
  } finally {
    await ctx.close();
  }
}

async function pipeline(url: string) {
  const t0 = Date.now();
  const check = await getCheck(url);
  const read = check.page ? { via: check.page.via, ok: check.page.ok, chars: check.page.text.length, links: check.page.links.length, reason: check.page.reason } : null;
  const out: Record<string, unknown> = { verdict: check.verdict, read, fingerprint: !!check.fingerprint };
  if (check.verdict.portfolio && check.page) {
    const p = check.page;
    const extra = [p.title && `Título: ${p.title}`, p.description && `Descripción: ${p.description}`].filter(Boolean).join('\n');
    const pageText = extra ? `${p.text}\n${extra}` : p.text;
    const r = await runProfileAudit({ targetUrl: url, pageText, links: p.links, scraperRan: p.ok, githubInput: null });
    const linkedinCheck = r.checks.find((c) => c.id === 'linkedin');
    out.profile = {
      github: { status: r.github.status, username: r.github.username, reason: 'reason' in r.github ? r.github.reason : undefined },
      name: r.inferred.name.value,
      role: r.inferred.role.value,
      roleSource: r.inferred.role.source,
      years: r.inferred.years.value,
      city: r.inferred.city.value,
      english: r.inferred.english.value,
      linkedin: linkedinCheck?.status ?? null,
      stack: r.inferred.stack.length,
      projects: r.inferred.projects.length,
      llm: r.inferred.llm,
      score: r.score,
    };
  }
  out.ms = Date.now() - t0;
  return out;
}

writeFileSync(outFile, '');
const browser = await chromium.launch();
let next = 0;
async function worker() {
  while (next < entries.length) {
    const e = entries[next++];
    const [p, o] = await Promise.all([pipeline(e.url).catch((err) => ({ error: String(err).slice(0, 200) })), oracle(browser, e.url)]);
    const row = { ...e, pipeline: p, oracle: o };
    appendFileSync(outFile, JSON.stringify(row) + '\n');
    const v = (p as { verdict?: { portfolio: boolean } }).verdict;
    console.log(`${v ? (v.portfolio ? 'pasa   ' : 'rechaza') : 'ERROR  '} ${e.url}`);
  }
}
await Promise.all([worker(), worker(), worker()]);
await browser.close();
console.log(`\nResultados en ${outFile}`);
process.exit(0);
