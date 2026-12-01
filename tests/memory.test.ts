import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  decide, HISTORY_KEEP_DAYS, HISTORY_KEEP_MS, PROFILE_KEEP_HOURS, REANALYZE_AFTER_MINUTES, REANALYZE_AFTER_MS, REPORT_KEEP_DAYS,
} from '../src/lib/memoryPolicy.ts';
import { _setStore, githubKey, openStore, urlKey, type Store } from '../src/lib/store.ts';
import { evolutionLine, fmtDayTime, memoryLine, retryText } from '../src/lib/evolution.ts';
import { runProfile, runWeb } from '../src/lib/memory.ts';
import { _resetShared } from '../src/lib/shared.ts';
import { PRIVACIDAD } from '../src/lib/legal.ts';
import type { AuditReport, ProfileReport } from '../src/lib/types.ts';

const H = 3_600_000;
const D = 24 * H;
const NOW = Date.UTC(2026, 11, 1, 16, 0, 0);

// ── Plazos ─────────────────────────────────────────────────────────────────

test('otra huella: se analiza siempre, aunque el informe sea de hace un minuto', () => {
  const d = decide({ fingerprint: 'a', at: NOW - 60_000 }, 'b', NOW, 'web', false);
  assert.deepEqual(d, { reuse: false, retryAt: null, unchanged: false });
  assert.equal(decide({ fingerprint: 'a', at: NOW - 60_000 }, 'b', NOW, 'web', true).reuse, false);
});

test('misma huella: se reaprovecha la web hasta 7 días y el perfil hasta 24 h', () => {
  const at = (ms: number) => ({ fingerprint: 'a', at: NOW - ms });
  assert.equal(decide(at(6 * D), 'a', NOW, 'web').reuse, true);
  assert.equal(decide(at(7 * D + 1), 'a', NOW, 'web').reuse, false);
  assert.equal(decide(at(23 * H), 'a', NOW, 'profile').reuse, true);
  assert.equal(decide(at(25 * H), 'a', NOW, 'profile').reuse, false);
  assert.equal(decide(null, 'a', NOW, 'web').reuse, false);
});

test('«Volver a analizar» sin cambios: una vez por hora y web, y dice cuándo', () => {
  const saved = { fingerprint: 'a', at: NOW - 20 * 60_000 };
  const early = decide(saved, 'a', NOW, 'web', true);
  assert.equal(early.reuse, true, 'a los 20 minutos se enseña el guardado');
  assert.equal(early.retryAt, saved.at + REANALYZE_AFTER_MS);
  assert.equal(decide({ fingerprint: 'a', at: NOW - 61 * 60_000 }, 'a', NOW, 'web', true).reuse, false, 'pasada la hora, se analiza');
  assert.equal(decide({ fingerprint: 'a', at: NOW - 61 * 60_000 }, 'a', NOW, 'web', false).reuse, true, 'sin pedirlo, se sigue enseñando el guardado');
  assert.equal(decide({ fingerprint: 'a', at: NOW - 61 * 60_000 }, 'a', NOW, 'web', false).retryAt, null);
});

// ── Almacén ────────────────────────────────────────────────────────────────

function tmpStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'folio-store-'));
  return { store: openStore(dir), dir, done: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

const web = (over: Partial<AuditReport> = {}): AuditReport => ({
  id: 'r1', url: 'https://ana.dev/', timestamp: new Date(NOW).toISOString(),
  lighthouse: { performance: 90, accessibility: 95, bestPractices: 100, seo: 100, measured: true },
  links: { total: 3, broken: 1, items: [] }, buttons: { total: 2, broken: 1, items: [] }, consoleErrors: [],
  screenshots: {}, advice: 'Receta con el nombre Ana Pérez', overallScore: 80, scraperRan: true, ...over,
});

test('el almacén guarda y devuelve informes, cuenta webs distintas y purga por plazos', () => {
  const { store, done } = tmpStore();
  try {
    assert.equal(store.countPortfolios(), 0);
    store.putWeb('https://ana.dev/', 'fp1', web(), NOW);
    assert.equal(store.getWeb('https://ana.dev/')?.report.advice, 'Receta con el nombre Ana Pérez');
    assert.equal(store.getWeb('https://otra.dev/'), null);

    const row = { fingerprint: 'fp1', webScore: 80, performance: 90, accessibility: 95, bestPractices: 100, seo: 100, brokenLinks: 1, smallButtons: 1, consoleErrors: 0, profileScore: null, checks: null };
    store.addHistory({ url: 'https://ana.dev/', kind: 'web', at: NOW - 400 * D, ...row });
    store.addHistory({ url: 'https://ana.dev/', kind: 'web', at: NOW - 5 * D, ...row, fingerprint: 'fp0', webScore: 65, brokenLinks: 3 });
    store.addHistory({ url: 'https://beto.dev/', kind: 'web', at: NOW - 1 * D, ...row });
    store.addHistory({ url: 'https://ana.dev/', kind: 'profile', at: NOW, ...row, webScore: null, profileScore: 72, checks: { a: 'ok', b: 'fail' } });
    assert.equal(store.countPortfolios(), 2, 'webs distintas, no análisis');

    const prev = store.previous('https://ana.dev/', 'web', 'fp1');
    assert.equal(prev?.webScore, 65);
    assert.equal(prev?.brokenLinks, 3);
    assert.equal(store.previous('https://ana.dev/', 'web', 'fp0')?.webScore, 80, 'el anterior con otra huella');
    assert.deepEqual(store.previous('https://ana.dev/', 'profile', 'zz')?.checks, { a: 'ok', b: 'fail' });

    const gone = store.purge(NOW);
    assert.equal(gone.history, 1, 'el de hace 400 días ya no está');
    assert.equal(store.getWeb('https://ana.dev/') !== null, true, 'el informe de ahora sigue');
    store.purge(NOW + 8 * D);
    assert.equal(store.getWeb('https://ana.dev/'), null, 'a los 8 días el informe completo se borra');
    assert.equal(store.countPortfolios(), 2, 'el historial aguanta (menos de 365 días)');
    store.purge(NOW + HISTORY_KEEP_MS + D);
    assert.equal(store.countPortfolios(), 0);
  } finally {
    store.close();
    done();
  }
});

test('el perfil se borra a las 24 h y no se mezcla entre usuarios de GitHub', () => {
  const { store, done } = tmpStore();
  try {
    const prof = { inferred: {}, github: {}, checks: [], score: 70 } as unknown as ProfileReport;
    store.putProfile('https://ana.dev/', 'ana', 'fp', prof, NOW);
    assert.ok(store.getProfile('https://ana.dev/', 'ana'));
    assert.equal(store.getProfile('https://ana.dev/', 'otra'), null);
    store.purge(NOW + 25 * H);
    assert.equal(store.getProfile('https://ana.dev/', 'ana'), null);
  } finally {
    store.close();
    done();
  }
});

test('dos conexiones a la vez a la misma base (el relevo de Coolify) no se pisan', () => {
  const { store, dir, done } = tmpStore();
  try {
    const otra = openStore(dir);
    store.putWeb('https://a.dev/', 'x', web(), NOW);
    otra.putWeb('https://b.dev/', 'y', web(), NOW);
    assert.ok(store.getWeb('https://b.dev/'));
    assert.ok(otra.getWeb('https://a.dev/'));
    otra.close();
  } finally {
    store.close();
    done();
  }
});

test('la misma web escrita de dos formas es una sola', () => {
  assert.equal(urlKey('https://Ana.dev/#contacto'), 'https://ana.dev/');
  assert.equal(urlKey('https://ana.dev/blog/'), urlKey('https://ana.dev/blog'));
  assert.equal(githubKey(' @Ana '), 'ana');
  assert.equal(githubKey(null), '');
});

// ── Orquestación ───────────────────────────────────────────────────────────

function withStore<T>(fn: (s: Store) => Promise<T>) {
  return async () => {
    const t = tmpStore();
    _setStore(t.store);
    _resetShared();
    try {
      await fn(t.store);
    } finally {
      _setStore(null);
      t.store.close();
      t.done();
    }
  };
}

test(
  'runWeb: la segunda vez no analiza; si la huella cambia, sí, y enseña la evolución',
  withStore(async () => {
    let runs = 0;
    let t = NOW;
    const analyze = (score: number, broken: number) => async () => (runs++, web({ overallScore: score, links: { total: 5, broken, items: [] }, timestamp: new Date(t).toISOString() }));
    const url = 'https://ana.dev/';

    const first = await runWeb(url, 'fp1', false, analyze(65, 3), () => t);
    assert.equal(runs, 1);
    assert.equal(first.memory?.reused, false);
    assert.equal(first.memory?.previous, undefined);

    t += 10 * 60_000;
    const second = await runWeb(url, 'fp1', false, analyze(99, 0), () => t);
    assert.equal(runs, 1, 'no se vuelve a analizar');
    assert.equal(second.overallScore, 65);
    assert.equal(second.memory?.reused, true);
    assert.equal(second.memory?.unchanged, true);
    assert.equal(second.memory?.analyzedAt, new Date(NOW).toISOString());

    t += 5 * 60_000;
    const blocked = await runWeb(url, 'fp1', true, analyze(99, 0), () => t);
    assert.equal(runs, 1, '«Volver a analizar» a los 15 minutos no analiza');
    assert.equal(blocked.memory?.retryAt, new Date(NOW + REANALYZE_AFTER_MS).toISOString());

    t += 2 * H;
    const forced = await runWeb(url, 'fp1', true, analyze(70, 2), () => t);
    assert.equal(runs, 2, 'pasada la hora, sí');
    assert.equal(forced.overallScore, 70);

    // La página cambió (otra huella): análisis nuevo aunque no haya pasado la hora.
    t += 60_000;
    const changed = await runWeb(url, 'fp2', false, analyze(80, 0), () => t);
    assert.equal(runs, 3);
    assert.equal(changed.memory?.previous?.webScore, 70, 'se compara con el último análisis de otra huella');
    assert.equal(evolutionLine([changed.memory!.previous!], { webScore: 80, brokenLinks: 0 }), `Desde el ${fmtDayTime(changed.memory!.previous!.at).slice(0, 5)}: web 70 → 80 · enlaces rotos 2 → 0`);
  }),
);

test(
  'runWeb: un informe a medias (sin navegador o sin PageSpeed) no se recuerda',
  withStore(async (s) => {
    let runs = 0;
    const half = async () => (runs++, web({ scraperRan: false, overallScore: null }));
    const a = await runWeb('https://ana.dev/', 'fp', false, half, () => NOW);
    assert.equal(a.memory?.retryAt, null, 'no hay espera: no hay nada guardado');
    await runWeb('https://ana.dev/', 'fp', false, half, () => NOW + 10 * 60_000);
    assert.equal(runs, 2);
    assert.equal(s.getWeb('https://ana.dev/'), null);
    assert.equal(s.countPortfolios(), 0, 'sin nota no hay historial');
  }),
);

test(
  'runWeb: sin huella (no se pudo leer la página) analiza y no guarda; sin base, también analiza',
  withStore(async (s) => {
    let runs = 0;
    const ok = async () => (runs++, web());
    const r = await runWeb('https://ana.dev/', null, false, ok, () => NOW);
    assert.equal(r.memory, undefined);
    assert.equal(s.getWeb('https://ana.dev/'), null);
    _setStore(null); // sin base
    const r2 = await runWeb('https://ana.dev/', 'fp', false, ok, () => NOW);
    assert.equal(runs, 2);
    assert.equal(r2.memory, undefined);
  }),
);

test(
  'runProfile: se reaprovecha 24 h con el mismo GitHub; con otro usuario, no',
  withStore(async () => {
    let runs = 0;
    const prof = (score: number) => async () =>
      (runs++, { inferred: { llm: 'ok' }, github: { status: 'ok' }, checks: [{ id: 'x', status: 'ok' }], score, page: { ok: true } } as unknown as ProfileReport);
    let t = NOW;
    await runProfile('https://ana.dev/', 'Ana', 'fp', false, prof(72), () => t);
    t += 2 * H;
    const again = await runProfile('https://ana.dev/', '@ana', 'fp', false, prof(99), () => t);
    assert.equal(runs, 1);
    assert.equal(again.score, 72);
    await runProfile('https://ana.dev/', 'otra', 'fp', false, prof(50), () => t);
    assert.equal(runs, 2, 'otro usuario de GitHub, otro análisis');
    t += (PROFILE_KEEP_HOURS + 1) * H;
    await runProfile('https://ana.dev/', 'ana', 'fp', false, prof(80), () => t);
    assert.equal(runs, 3, 'pasadas 24 h, de nuevo (GitHub cambia por su lado)');
  }),
);

test(
  'runProfile: sin modelo o con GitHub limitado no se recuerda',
  withStore(async (s) => {
    const degraded = async () => ({ inferred: { llm: 'skip' }, github: { status: 'rate-limited' }, checks: [], score: 40, page: { ok: true } }) as unknown as ProfileReport;
    await runProfile('https://ana.dev/', 'ana', 'fp', false, degraded, () => NOW);
    assert.equal(s.getProfile('https://ana.dev/', 'ana'), null);
  }),
);

// ── Evolución y líneas de fecha ────────────────────────────────────────────

test('evolución: solo lo medido las dos veces; sin cambios, sin línea', () => {
  const at = new Date(2026, 10, 12, 10, 0).toISOString(); // 12-11, hora local
  const line = evolutionLine([{ at, webScore: 65, brokenLinks: 3 }, { at, profileScore: 72 }], { webScore: 80, brokenLinks: 0, profileScore: 91 });
  assert.equal(line, 'Desde el 12-11: web 65 → 80 · perfil 72 → 91 · enlaces rotos 3 → 0');
  assert.equal(evolutionLine([{ at, webScore: 65 }], { webScore: 65 }), null);
  assert.equal(evolutionLine([{ at, webScore: 65 }], { webScore: null }), null);
  assert.equal(evolutionLine([], { webScore: 80 }), null);
});

test('línea de fecha del informe reaprovechado y espera del botón', () => {
  const at = new Date(2026, 11, 1, 16, 43).toISOString();
  const m = { analyzedAt: at, reused: true, unchanged: true, retryAt: new Date(2026, 11, 1, 17, 43).toISOString() };
  assert.equal(memoryLine(m), 'Análisis del 01-12 a las 16:43 · la página no ha cambiado desde entonces');
  assert.equal(memoryLine({ ...m, reused: false, unchanged: false }), 'Análisis del 01-12 a las 16:43');
  assert.equal(retryText(m, new Date(2026, 11, 1, 17, 0).getTime()), '17:43');
  assert.equal(retryText(m, new Date(2026, 11, 1, 18, 0).getTime()), null);
  assert.equal(retryText({ ...m, retryAt: null }), null);
});

// ── Privacidad: el texto dice lo que hace el código ────────────────────────

test('la política de privacidad cuenta los mismos plazos que el código', () => {
  const grab = (re: RegExp) => {
    const m = re.exec(PRIVACIDAD);
    assert.ok(m, `no está en /privacidad: ${re}`);
    return Number(m[1]);
  };
  assert.equal(grab(/\*\*El informe completo\*\*, durante \*\*(\d+) días\*\*/), REPORT_KEEP_DAYS);
  assert.equal(grab(/\*\*El informe del perfil\*\*[^*]*\*\*(\d+) horas\*\*/), PROFILE_KEEP_HOURS);
  assert.equal(grab(/\*\*El historial\*\*, durante \*\*(\d+) días\*\*/), HISTORY_KEEP_DAYS);
  assert.equal(grab(/una vez cada (\d+) minutos/), REANALYZE_AFTER_MINUTES);
  // La base legal, la finalidad y el derecho de borrado también están.
  assert.match(PRIVACIDAD, /interés legítimo \(RGPD art\. 6\.1\.f\)/);
  assert.match(PRIVACIDAD, /no repetir trabajo y enseñar\s+la evolución/);
  assert.match(PRIVACIDAD, /Para que se borre el informe y el\s+historial/);
  assert.doesNotMatch(PRIVACIDAD, /El informe no se guarda/);
  // Y los plazos del resto del texto no se quedaron con otra cifra.
  assert.equal(grab(/El informe de la web, \*\*(\d+) días\*\*/), REPORT_KEEP_DAYS);
  assert.equal(grab(/El informe del perfil, \*\*(\d+) horas\*\*/), PROFILE_KEEP_HOURS);
  assert.equal(grab(/El\s+historial de números, \*\*(\d+) días\*\*/), HISTORY_KEEP_DAYS);
});
