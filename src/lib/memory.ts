// Decide si un análisis se rehace o se enseña el guardado, y lo guarda al
// terminar. Todo lo de la base va protegido: si falla, se analiza igual y sin
// memoria (nunca una caída por esto).

import { decide, REANALYZE_AFTER_MS } from './memoryPolicy.ts';
import { getStore, githubKey, urlKey, type NewHistoryRow, type Store } from './store.ts';
import { shareRun } from './shared.ts';
import type { AuditReport, PreviousNumbers, ProfileReport } from './types.ts';

const iso = (ms: number) => new Date(ms).toISOString();

function safe<T>(what: string, fn: (s: Store) => T): T | null {
  const s = getStore();
  if (!s) return null;
  try {
    return fn(s);
  } catch (e) {
    console.error(`[FolioDoctor] Memoria de informes (${what}):`, e);
    return null;
  }
}

// Una web medida a medias (sin navegador o sin PageSpeed) no se recuerda:
// repetiría 7 días un informe incompleto.
export const webIsWhole = (r: AuditReport) => r.scraperRan !== false && r.lighthouse.measured !== false;

export function webNumbers(r: AuditReport): Omit<NewHistoryRow, 'url' | 'fingerprint'> {
  const lh = r.lighthouse.measured !== false;
  return {
    kind: 'web',
    webScore: r.overallScore,
    performance: lh ? r.lighthouse.performance : null,
    accessibility: lh ? r.lighthouse.accessibility : null,
    bestPractices: lh ? r.lighthouse.bestPractices : null,
    seo: lh ? r.lighthouse.seo : null,
    brokenLinks: r.scraperRan !== false ? r.links.broken : null,
    smallButtons: r.scraperRan !== false ? r.buttons.broken : null,
    consoleErrors: r.scraperRan !== false ? r.consoleErrors.length : null,
    profileScore: null,
    checks: null,
  };
}

export function profileNumbers(r: ProfileReport): Omit<NewHistoryRow, 'url' | 'fingerprint'> {
  return {
    kind: 'profile',
    webScore: null, performance: null, accessibility: null, bestPractices: null, seo: null,
    brokenLinks: null, smallButtons: null, consoleErrors: null,
    profileScore: r.score,
    checks: Object.fromEntries(r.checks.map((c) => [c.id, c.status])),
  };
}

// El perfil se recuerda si el modelo y GitHub respondieron: si no, saldría
// «por reglas» o sin GitHub durante 24 h por un fallo de un momento.
export const profileIsWhole = (r: ProfileReport) =>
  r.page?.ok !== false && r.inferred.llm === 'ok' && r.github.status !== 'rate-limited' && r.github.status !== 'error';

export async function runWeb(
  targetUrl: string,
  fingerprint: string | null,
  force: boolean,
  analyze: () => Promise<AuditReport>,
  now = Date.now,
): Promise<AuditReport> {
  if (!fingerprint) return analyze();
  const key = urlKey(targetUrl);
  const saved = safe('leer web', (s) => s.getWeb(key));
  const d = decide(saved, fingerprint, now(), 'web', force);
  const previous = (): PreviousNumbers | undefined => {
    const p = safe('anterior web', (s) => s.previous(key, 'web', fingerprint));
    return p ? { at: iso(p.at), webScore: p.webScore, brokenLinks: p.brokenLinks } : undefined;
  };
  if (saved && d.reuse) {
    return {
      ...saved.report,
      memory: { analyzedAt: iso(saved.at), reused: true, unchanged: true, retryAt: d.retryAt ? iso(d.retryAt) : null, previous: previous() },
    };
  }
  const report = await shareRun(`audit:${targetUrl}|${fingerprint}`, async () => {
    const r = await analyze();
    const at = now();
    if (webIsWhole(r)) safe('guardar web', (s) => s.putWeb(key, fingerprint, r, at));
    if (r.overallScore != null) safe('historial web', (s) => s.addHistory({ url: key, fingerprint, at, ...webNumbers(r) }));
    return r;
  }, now);
  const at = Date.parse(report.timestamp) || now();
  return {
    ...report,
    memory: getStore()
      ? { analyzedAt: iso(at), reused: false, unchanged: false, retryAt: webIsWhole(report) ? iso(at + REANALYZE_AFTER_MS) : null, previous: previous() }
      : undefined,
  };
}

export async function runProfile(
  targetUrl: string,
  githubInput: string | null,
  fingerprint: string | null,
  force: boolean,
  analyze: () => Promise<ProfileReport>,
  now = Date.now,
): Promise<ProfileReport> {
  if (!fingerprint) return analyze();
  const key = urlKey(targetUrl);
  const gh = githubKey(githubInput);
  const saved = safe('leer perfil', (s) => s.getProfile(key, gh));
  const d = decide(saved, fingerprint, now(), 'profile', force);
  const previous = (): PreviousNumbers | undefined => {
    const p = safe('anterior perfil', (s) => s.previous(key, 'profile', fingerprint));
    return p ? { at: iso(p.at), profileScore: p.profileScore } : undefined;
  };
  if (saved && d.reuse) {
    return {
      ...saved.report,
      memory: { analyzedAt: iso(saved.at), reused: true, unchanged: true, retryAt: d.retryAt ? iso(d.retryAt) : null, previous: previous() },
    };
  }
  const report = await shareRun(`profile:${targetUrl}|${gh}|${fingerprint}`, async () => {
    const r = await analyze();
    const at = now();
    if (profileIsWhole(r)) safe('guardar perfil', (s) => s.putProfile(key, gh, fingerprint, r, at));
    if (r.score != null) safe('historial perfil', (s) => s.addHistory({ url: key, fingerprint, at, ...profileNumbers(r) }));
    return r;
  }, now);
  return {
    ...report,
    memory: getStore()
      ? { analyzedAt: iso(now()), reused: false, unchanged: false, retryAt: profileIsWhole(report) ? iso(now() + REANALYZE_AFTER_MS) : null, previous: previous() }
      : undefined,
  };
}
