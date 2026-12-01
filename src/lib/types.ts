export interface LinkAuditResult {
  url: string;
  text: string;
  status: number | string;
  ok: boolean;
  type: 'internal' | 'external';
}

export interface ButtonAuditResult {
  selector: string;
  text: string;
  tag: 'BUTTON' | 'A' | 'DIV' | 'SPAN' | 'INPUT';
  hasHover: boolean;
  isClickableAreaOk: boolean; // Bounding box validation
  issues?: string[];
}

export interface ConsoleMessageResult {
  type: string;
  text: string;
  location?: string;
}

export interface LighthouseResult {
  performance: number;
  accessibility: number;
  bestPractices: number;
  seo: number;
  measured?: boolean; // false = PageSpeed no respondió; las cifras no valen
}

// Lo que el servidor recuerda de esta página (src/lib/memory.ts). Va aparte del
// informe: se calcula en cada respuesta y no se guarda con él.
export interface PreviousNumbers {
  at: string; // ISO: cuándo se midió
  webScore?: number | null;
  brokenLinks?: number | null;
  profileScore?: number | null;
}

export interface Memory {
  analyzedAt: string; // ISO: cuándo se hizo el análisis que se enseña
  reused: boolean; // se enseña el informe guardado, no uno nuevo
  unchanged: boolean; // la página no ha cambiado desde ese análisis
  retryAt: string | null; // ISO: desde cuándo se puede volver a analizar sin cambios; null si ya se puede
  previous?: PreviousNumbers; // el último análisis con otra huella, para la evolución
}

export interface AuditReport {
  id: string;
  url: string;
  timestamp: string;
  lighthouse: LighthouseResult;
  links: {
    total: number;
    broken: number;
    items: LinkAuditResult[];
  };
  buttons: {
    total: number;
    broken: number;
    items: ButtonAuditResult[];
  };
  consoleErrors: ConsoleMessageResult[];
  screenshots: {
    desktop?: string; // base64
    mobile?: string;  // base64
  };
  advice?: string; // OpenRouter Markdown output
  overallScore: number | null; // 0-100; null si no se pudo medir nada
  scraperRan?: boolean; // false = el navegador no abrió la página
  memory?: Memory;
}

// ── Perfil profesional ────────────────────────────────────────────────────
// Toda comprobación tiene tres estados de verdad y uno de "no se pudo": la
// ausencia de datos NO es un aprobado (ver AGENTS.md, "el aprobado falso").
export type CheckStatus = 'ok' | 'warn' | 'fail' | 'skip';

export interface ProfileCheck {
  id: string;
  area: 'web' | 'github';
  label: string;
  status: CheckStatus;
  detail: string; // qué se ha visto, con la cifra
  fix?: string; // qué hacer si no está bien
  weight: number;
}

export interface Inferred<T> {
  value: T | null;
  evidence: string | null; // cita literal de la web que lo respalda
  source: 'web' | 'github' | 'reglas' | null;
}

export interface GithubRepoSummary {
  name: string;
  url: string;
  description: string | null;
  language: string | null;
  stars: number;
  homepage: string | null;
  hasReadme: boolean | null; // null = no se miró
  license: string | null;
  topics: string[];
  pushedAt: string;
}

export interface GithubSummary {
  status: 'ok' | 'not-found' | 'rate-limited' | 'error' | 'not-linked';
  username: string | null;
  reason?: string;
  profile?: {
    name: string | null;
    bio: string | null;
    location: string | null;
    blog: string | null;
    followers: number;
    publicRepos: number;
    createdAt: string;
    hasProfileReadme: boolean;
  };
  repos?: {
    own: number;
    forks: number;
    archived: number;
    totalStars: number;
    withDescription: number;
    withHomepage: number;
    withLicense: number;
    activeLast90d: number;
    lastPushAt: string | null;
    languages: Record<string, number>; // lenguaje principal → nº de repos propios
    top: GithubRepoSummary[];
  };
}

export interface ProfileReport {
  inferred: {
    name: Inferred<string>;
    role: Inferred<string>;
    years: Inferred<number>;
    city: Inferred<string>;
    english: Inferred<0 | 1 | 2 | 3>;
    modality: Inferred<'onsite' | 'hybrid' | 'remote'>;
    projects: { name: string; url: string | null }[];
    stack: { name: string; source: 'web' | 'github' }[];
    llm: 'ok' | 'skip' | 'error'; // si el modelo no respondió, se dice
  };
  github: GithubSummary;
  checks: ProfileCheck[];
  score: number | null; // % ponderado de lo que se pudo comprobar
  // Cómo se leyó la página para el perfil (sin navegador si se puede).
  page?: { via: 'html' | 'navegador' | 'ninguno'; ok: boolean; chars: number; reason?: string };
  memory?: Memory;
}
