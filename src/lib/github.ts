// GitHub: perfil y repositorios públicos por la API REST oficial.
//
// Sin token, GitHub deja 60 peticiones por hora y por IP; con GITHUB_TOKEN
// (opcional, solo lectura de datos públicos) 5.000. Cada análisis gasta como
// mucho 3 + TOP_REPOS peticiones. Si se acaba el cupo, se dice: no se pinta
// como "perfil vacío".

import type { GithubRepoSummary, GithubSummary } from './types.ts';

const TOP_REPOS = 6;
const DAY = 24 * 60 * 60 * 1000;

// Primeras rutas de github.com que no son usuarios.
const RESERVED = new Set([
  'about', 'apps', 'blog', 'collections', 'contact', 'customer-stories', 'enterprise', 'events', 'explore',
  'features', 'login', 'marketplace', 'new', 'notifications', 'orgs', 'organizations', 'pricing', 'pulls',
  'issues', 'search', 'security', 'settings', 'site', 'sponsors', 'topics', 'trending', 'readme', 'join',
]);

// El usuario más enlazado desde la web. Un portafolio enlaza su perfil y sus
// repos; los enlaces a repos ajenos (una librería, un fork) pesan menos que el
// propio perfil, por eso el enlace a la raíz cuenta doble.
export function githubUserFromLinks(urls: string[]): string | null {
  const score = new Map<string, number>();
  for (const raw of urls) {
    let u: URL;
    try {
      u = new URL(raw);
    } catch {
      continue;
    }
    if (u.hostname !== 'github.com' && u.hostname !== 'www.github.com') continue;
    const parts = u.pathname.split('/').filter(Boolean);
    if (!parts.length) continue;
    const user = parts[0].toLowerCase();
    if (RESERVED.has(user) || !/^[a-z0-9-]{1,39}$/.test(user)) continue;
    score.set(user, (score.get(user) ?? 0) + (parts.length === 1 ? 2 : 1));
  }
  let best: string | null = null;
  let max = 0;
  for (const [user, n] of score) if (n > max) [best, max] = [user, n];
  return best;
}

export function normalizeGithubUser(input: string): string | null {
  const s = input.trim().replace(/^@/, '');
  if (!s) return null;
  if (s.includes('github.com')) return githubUserFromLinks([s.startsWith('http') ? s : `https://${s}`]);
  return /^[a-z0-9-]{1,39}$/i.test(s) ? s.toLowerCase() : null;
}

// Forma mínima de lo que devuelve la API (solo lo que usamos).
export interface ApiUser {
  login: string;
  name: string | null;
  bio: string | null;
  location: string | null;
  blog: string | null;
  followers: number;
  public_repos: number;
  created_at: string;
}
export interface ApiRepo {
  name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  homepage: string | null;
  license: { spdx_id: string | null } | null;
  topics?: string[];
  fork: boolean;
  archived: boolean;
  pushed_at: string;
}

// Los repos que enseñarías: propios, no archivados, primero los que tienen
// estrellas y luego los más recientes.
export function pickTopRepos(repos: ApiRepo[], n = TOP_REPOS): ApiRepo[] {
  return repos
    .filter((r) => !r.fork && !r.archived)
    .sort((a, b) => b.stargazers_count - a.stargazers_count || Date.parse(b.pushed_at) - Date.parse(a.pushed_at))
    .slice(0, n);
}

export function summarizeGithub(
  user: ApiUser,
  repos: ApiRepo[],
  readmes: Map<string, boolean>,
  hasProfileReadme: boolean,
  now = Date.now(),
): GithubSummary {
  const own = repos.filter((r) => !r.fork);
  const languages: Record<string, number> = {};
  for (const r of own) if (r.language) languages[r.language] = (languages[r.language] ?? 0) + 1;
  const lastPush = own.map((r) => Date.parse(r.pushed_at)).sort((a, b) => b - a)[0];

  const top: GithubRepoSummary[] = pickTopRepos(repos).map((r) => ({
    name: r.name,
    url: r.html_url,
    description: r.description,
    language: r.language,
    stars: r.stargazers_count,
    homepage: r.homepage || null,
    hasReadme: readmes.has(r.name) ? readmes.get(r.name)! : null,
    license: r.license?.spdx_id && r.license.spdx_id !== 'NOASSERTION' ? r.license.spdx_id : null,
    topics: r.topics ?? [],
    pushedAt: r.pushed_at,
  }));

  return {
    status: 'ok',
    username: user.login,
    profile: {
      name: user.name,
      bio: user.bio,
      location: user.location,
      blog: user.blog || null,
      followers: user.followers,
      publicRepos: user.public_repos,
      createdAt: user.created_at,
      hasProfileReadme,
    },
    repos: {
      own: own.length,
      forks: repos.length - own.length,
      archived: own.filter((r) => r.archived).length,
      totalStars: own.reduce((a, r) => a + r.stargazers_count, 0),
      withDescription: own.filter((r) => r.description && r.description.trim()).length,
      withHomepage: own.filter((r) => r.homepage && r.homepage.trim()).length,
      withLicense: own.filter((r) => r.license?.spdx_id && r.license.spdx_id !== 'NOASSERTION').length,
      activeLast90d: own.filter((r) => now - Date.parse(r.pushed_at) <= 90 * DAY).length,
      lastPushAt: lastPush ? new Date(lastPush).toISOString() : null,
      languages,
      top,
    },
  };
}

class RateLimited extends Error {}

// Si GitHub rechaza el token (caducado o revocado), se sigue sin él: 60 consultas
// por hora en vez de ninguna. Se avisa en el log una vez por proceso.
let tokenRejected = false;

async function gh(path: string): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'FolioDoctor',
  };
  const token = tokenRejected ? undefined : process.env.GITHUB_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  let res = await fetch(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(8000) });
  if (token && res.status === 401) {
    tokenRejected = true;
    console.error('[FolioDoctor] GitHub rechaza GITHUB_TOKEN (¿caducado?): sigo sin token. Renovarlo con ~/projects/bin/clave-foliodoctor github');
    delete headers.Authorization;
    res = await fetch(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(8000) });
  }
  if ((res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0') {
    throw new RateLimited();
  }
  return res;
}

export async function fetchGithub(username: string | null): Promise<GithubSummary> {
  if (!username) return { status: 'not-linked', username: null };
  const u = encodeURIComponent(username);
  try {
    const userRes = await gh(`/users/${u}`);
    if (userRes.status === 404) return { status: 'not-found', username };
    if (!userRes.ok) return { status: 'error', username, reason: `GitHub respondió ${userRes.status}` };
    const user = (await userRes.json()) as ApiUser;

    const reposRes = await gh(`/users/${u}/repos?per_page=100&sort=pushed&type=owner`);
    if (!reposRes.ok) return { status: 'error', username, reason: `GitHub respondió ${reposRes.status} al listar repos` };
    const repos = (await reposRes.json()) as ApiRepo[];

    // README: una petición por repo destacado y otra por el README de perfil
    // (el repo que se llama igual que el usuario).
    const top = pickTopRepos(repos);
    const readmes = new Map<string, boolean>();
    const [profileReadme] = await Promise.all([
      gh(`/repos/${u}/${u}/readme`).then((r) => r.ok),
      ...top.map((r) =>
        gh(`/repos/${u}/${encodeURIComponent(r.name)}/readme`).then((res) => {
          if (res.ok || res.status === 404) readmes.set(r.name, res.ok);
        }),
      ),
    ]);

    return summarizeGithub(user, repos, readmes, profileReadme);
  } catch (e) {
    if (e instanceof RateLimited) {
      return { status: 'rate-limited', username, reason: 'Se ha agotado el cupo de la API de GitHub; vuelve a probar en una hora.' };
    }
    return { status: 'error', username, reason: e instanceof Error ? e.message : 'Error de red con GitHub' };
  }
}
