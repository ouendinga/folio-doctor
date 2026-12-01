// Memoria de informes en SQLite (node:sqlite, incluido en Node 22: sin
// dependencias). Qué se guarda y cuánto tiempo, en src/lib/memoryPolicy.ts y,
// para quien usa la web, en /privacidad (src/lib/legal.ts).
//
//  - web_reports / profile_reports: el informe completo, para reaprovecharlo.
//  - history: solo números (sin nombre, ciudad, años ni texto), un año.
//
// Si la base no se puede abrir, la aplicación sigue sin memoria (getStore da
// null) y lo dice en el registro: la memoria es un extra, nunca una caída.
// Modo WAL: en el relevo de Coolify hay dos contenedores escribiendo a la vez.

import fs from 'node:fs';
import path from 'node:path';
import type { AuditReport, ProfileReport } from './types.ts';
import { HISTORY_KEEP_MS, PROFILE_KEEP_MS, REPORT_KEEP_MS } from './memoryPolicy.ts';

// Lo mínimo de node:sqlite que se usa (@types/node 20 no lo trae).
interface Statement {
  run(...params: unknown[]): unknown;
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
}
interface Db {
  exec(sql: string): void;
  prepare(sql: string): Statement;
  close(): void;
}

// La misma web escrita de dos formas es una sola: sin # y sin barra final.
export function urlKey(raw: string): string {
  const u = new URL(raw);
  u.hash = '';
  if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, '') || '/';
  return u.toString();
}

export const githubKey = (g: string | null | undefined) => (g ?? '').trim().replace(/^@/, '').toLowerCase();

export interface HistoryRow {
  url: string;
  at: number;
  kind: 'web' | 'profile';
  fingerprint: string;
  webScore: number | null;
  performance: number | null;
  accessibility: number | null;
  bestPractices: number | null;
  seo: number | null;
  brokenLinks: number | null;
  smallButtons: number | null;
  consoleErrors: number | null;
  profileScore: number | null;
  checks: Record<string, string> | null; // id de la comprobación → ok/warn/fail/skip
}

export type NewHistoryRow = Omit<HistoryRow, 'at'> & { at?: number };

export interface Saved<T> {
  fingerprint: string;
  at: number;
  report: T;
}

export class Store {
  private db: Db;
  constructor(db: Db) {
    this.db = db;
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA synchronous = NORMAL;
      CREATE TABLE IF NOT EXISTS web_reports (
        url TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, at INTEGER NOT NULL, report TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS profile_reports (
        url TEXT NOT NULL, github TEXT NOT NULL, fingerprint TEXT NOT NULL, at INTEGER NOT NULL, report TEXT NOT NULL,
        PRIMARY KEY (url, github)
      );
      CREATE TABLE IF NOT EXISTS history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        url TEXT NOT NULL, at INTEGER NOT NULL, kind TEXT NOT NULL, fingerprint TEXT NOT NULL,
        web_score INTEGER, performance INTEGER, accessibility INTEGER, best_practices INTEGER, seo INTEGER,
        broken_links INTEGER, small_buttons INTEGER, console_errors INTEGER, profile_score INTEGER, checks TEXT
      );
      CREATE INDEX IF NOT EXISTS history_by_url ON history (url, kind, at);
    `);
  }

  getWeb(url: string): Saved<AuditReport> | null {
    const r = this.db.prepare('SELECT fingerprint, at, report FROM web_reports WHERE url = ?').get(url);
    return r ? { fingerprint: String(r.fingerprint), at: Number(r.at), report: JSON.parse(String(r.report)) } : null;
  }

  putWeb(url: string, fingerprint: string, report: AuditReport, at = Date.now()) {
    this.db
      .prepare('INSERT OR REPLACE INTO web_reports (url, fingerprint, at, report) VALUES (?, ?, ?, ?)')
      .run(url, fingerprint, at, JSON.stringify(report));
  }

  getProfile(url: string, github: string): Saved<ProfileReport> | null {
    const r = this.db.prepare('SELECT fingerprint, at, report FROM profile_reports WHERE url = ? AND github = ?').get(url, github);
    return r ? { fingerprint: String(r.fingerprint), at: Number(r.at), report: JSON.parse(String(r.report)) } : null;
  }

  putProfile(url: string, github: string, fingerprint: string, report: ProfileReport, at = Date.now()) {
    this.db
      .prepare('INSERT OR REPLACE INTO profile_reports (url, github, fingerprint, at, report) VALUES (?, ?, ?, ?, ?)')
      .run(url, github, fingerprint, at, JSON.stringify(report));
  }

  addHistory(row: NewHistoryRow) {
    this.db
      .prepare(
        `INSERT INTO history (url, at, kind, fingerprint, web_score, performance, accessibility, best_practices, seo,
           broken_links, small_buttons, console_errors, profile_score, checks)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        row.url, row.at ?? Date.now(), row.kind, row.fingerprint, row.webScore, row.performance, row.accessibility,
        row.bestPractices, row.seo, row.brokenLinks, row.smallButtons, row.consoleErrors, row.profileScore,
        row.checks ? JSON.stringify(row.checks) : null,
      );
  }

  // El último análisis de ese tipo con OTRA huella: contra él se enseña la evolución.
  previous(url: string, kind: 'web' | 'profile', fingerprint: string): HistoryRow | null {
    const r = this.db
      .prepare('SELECT * FROM history WHERE url = ? AND kind = ? AND fingerprint != ? ORDER BY at DESC, id DESC LIMIT 1')
      .get(url, kind, fingerprint);
    if (!r) return null;
    const n = (v: unknown) => (v == null ? null : Number(v));
    return {
      url: String(r.url), at: Number(r.at), kind: r.kind === 'profile' ? 'profile' : 'web', fingerprint: String(r.fingerprint),
      webScore: n(r.web_score), performance: n(r.performance), accessibility: n(r.accessibility), bestPractices: n(r.best_practices),
      seo: n(r.seo), brokenLinks: n(r.broken_links), smallButtons: n(r.small_buttons), consoleErrors: n(r.console_errors),
      profileScore: n(r.profile_score), checks: r.checks ? JSON.parse(String(r.checks)) : null,
    };
  }

  // Número de webs distintas con algún análisis (el contador de la portada).
  countPortfolios(): number {
    return Number(this.db.prepare('SELECT COUNT(DISTINCT url) AS n FROM history').get()?.n ?? 0);
  }

  // Borra lo que ya pasó de plazo.
  purge(now = Date.now()): { reports: number; history: number } {
    const del = (sql: string, limit: number) => Number((this.db.prepare(sql).run(now - limit) as { changes?: number | bigint }).changes ?? 0);
    const reports =
      del('DELETE FROM web_reports WHERE at < ?', REPORT_KEEP_MS) + del('DELETE FROM profile_reports WHERE at < ?', PROFILE_KEEP_MS);
    const history = del('DELETE FROM history WHERE at < ?', HISTORY_KEEP_MS);
    return { reports, history };
  }

  close() {
    this.db.close();
  }
}

export function openStore(dir: string): Store {
  fs.mkdirSync(dir, { recursive: true });
  const sqlite = process.getBuiltinModule('node:sqlite') as unknown as { DatabaseSync: new (file: string) => Db };
  return new Store(new sqlite.DatabaseSync(path.join(dir, 'foliodoctor.db')));
}

export const dataDir = () => process.env.FOLIO_DATA_DIR || path.join(process.cwd(), '.data');

// Una sola base por proceso (las rutas y la instrumentación son paquetes
// distintos de Next pero el mismo proceso: el estado vive en globalThis).
const KEY = Symbol.for('foliodoctor.store');
interface Holder {
  store: Store | null;
  tried: boolean;
}
const holder = () => {
  const g = globalThis as unknown as Record<symbol, Holder | undefined>;
  return (g[KEY] ??= { store: null, tried: false });
};

const HOUR = 60 * 60_000;

export function getStore(): Store | null {
  const h = holder();
  if (h.tried) return h.store;
  h.tried = true;
  try {
    h.store = openStore(dataDir());
    const gone = h.store.purge();
    console.log(`[FolioDoctor] Memoria de informes abierta en ${dataDir()} (purga al arrancar: ${gone.reports} informes, ${gone.history} del historial).`);
    const timer = setInterval(() => {
      try {
        h.store?.purge();
      } catch (e) {
        console.error('[FolioDoctor] Falló la purga de la memoria:', e);
      }
    }, HOUR);
    timer.unref();
  } catch (e) {
    h.store = null;
    console.error(`[FolioDoctor] La memoria de informes NO está disponible (${e instanceof Error ? e.message : e}): se analiza sin recordar nada.`);
  }
  return h.store;
}

// Para las pruebas: base propia y limpiar al terminar.
export function _setStore(s: Store | null) {
  const h = holder();
  h.store = s;
  h.tried = true;
}
