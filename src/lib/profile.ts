// Perfil profesional: qué se deduce de la web y de GitHub, y qué comprobaciones
// pasa. Las deducciones del modelo de lenguaje solo se aceptan si traen una cita
// que aparezca LITERAL en la web: la cita la puede inventar el modelo, el texto
// de la página no.
//
// Módulo puro: se prueba con `node --test`.

import type { CheckStatus, GithubSummary, Inferred, ProfileCheck, ProfileReport } from './types.ts';
import { detectStackInText, stackFromGithubLanguages, stackFromTopics } from './stack.ts';
import { githubUserFromLinks } from './github.ts';

export const ROLES = [
  'Backend Developer',
  'Data Analyst & BI',
  'Data Engineer',
  'Data Scientist',
  'DevOps & SRE',
  'Engineering Management',
  'Frontend Developer',
  'Full-Stack Developer',
  'ML Engineer',
  'Mobile Developer',
  'Product Design (UI/UX)',
  'Product Manager',
  'Project & Delivery Manager',
  'QA & Testing',
  'Scrum Master & Agile Coach',
  'Software Architect',
  'SysAdmin',
  'Tech Lead',
  'Security Engineer',
] as const;

// Roles en los que un GitHub no es lo que se espera ver.
const NON_CODE_ROLES = new Set(['Product Design (UI/UX)', 'Product Manager', 'Project & Delivery Manager', 'Scrum Master & Agile Coach']);

// El orden importa en los empates: full stack antes que front y back.
const ROLE_RULES: [string, RegExp][] = [
  ['Full-Stack Developer', /\bfull[\s-]?stack\b/i],
  ['Frontend Developer', /\bfront[\s-]?end\b/i],
  ['Backend Developer', /\bback[\s-]?end\b/i],
  ['Mobile Developer', /\b(mobile|android|ios)\s+(developer|engineer|dev)\b|\bdesarrollador(a)?\s+(mobile|android|ios|de apps)\b/i],
  ['DevOps & SRE', /\b(devops|sre|site reliability|platform engineer|cloud engineer)\b/i],
  ['Data Engineer', /\b(data engineer|ingenier[oa] de datos)\b/i],
  ['Data Scientist', /\b(data scientist|científic[oa] de datos)\b/i],
  ['Data Analyst & BI', /\b(data analyst|analista de datos|business intelligence)\b/i],
  ['ML Engineer', /\b(ml|machine learning|ai|ia) engineer\b|\bingenier[oa] de (ia|machine learning)\b/i],
  ['Product Design (UI/UX)', /\b(ux|ui|ux\/ui|ui\/ux) designer\b|\bproduct designer\b|\bdiseñador(a)? (ux|ui|de producto)\b/i],
  ['Product Manager', /\bproduct (manager|owner)\b/i],
  ['QA & Testing', /\b(qa engineer|quality assurance|tester|test automation)\b/i],
  ['Tech Lead', /\b(tech(nical)? lead|líder técnico)\b/i],
  ['Software Architect', /\b(software|solutions?) architect\b|\barquitect[oa] (de software|de soluciones)\b/i],
  ['Engineering Management', /\b(engineering manager|head of engineering|vp of engineering)\b/i],
  ['Security Engineer', /\b(security engineer|ciberseguridad|cybersecurity|pentester)\b/i],
  ['SysAdmin', /\b(sysadmin|administrador(a)? de sistemas|system administrator)\b/i],
  ['Project & Delivery Manager', /\b(project manager|delivery manager|jef[ea] de proyecto)\b/i],
  ['Scrum Master & Agile Coach', /\b(scrum master|agile coach)\b/i],
];
const GENERIC_ROLE = /\b(developer|desarrollador(a)?|programador(a)?|software engineer|ingenier[oa] (de )?software|web dev)\b/i;

export const normalizeText = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();

// ¿La cita aparece de verdad en la página? Se compara normalizada (espacios,
// tildes, comillas tipográficas), nunca por parecido.
export function quoteIsInText(quote: string | null | undefined, pageText: string): boolean {
  if (!quote) return false;
  const q = normalizeText(quote);
  if (q.length < 3) return false;
  return normalizeText(pageText).includes(q);
}

function snippetAround(text: string, index: number, length: number): string {
  const start = Math.max(0, text.lastIndexOf('\n', index) + 1);
  const endNl = text.indexOf('\n', index + length);
  const end = endNl === -1 ? Math.min(text.length, index + length + 60) : endNl;
  return text.slice(start, Math.min(end, start + 140)).trim();
}

// Rol por reglas: la primera mención en la cabecera de la página manda.
export function roleFromRules(pageText: string): Inferred<string> {
  const head = pageText.slice(0, 1500);
  let best: { role: string; index: number; len: number } | null = null;
  for (const [role, re] of ROLE_RULES) {
    const m = re.exec(head);
    if (m && (!best || m.index < best.index)) best = { role, index: m.index, len: m[0].length };
  }
  if (!best) return { value: null, evidence: null, source: null };
  return { value: best.role, evidence: snippetAround(head, best.index, best.len), source: 'reglas' };
}

// Años de experiencia por reglas, cuando el modelo no responde o no los cita.
// Solo dos cosas: una frase explícita («más de 15 años de experiencia», «10+
// years of experience») o las fechas de la sección de experiencia cuando alguna
// llega a hoy («2018 — Present»). La cuenta la hace el código, nunca el modelo.
const YEARS_STATED =
  /(?:más de|mas de|over|more than)?\s*(\d{1,2})\s*\+?\s*(?:años|years)\s+(?:de\s+experiencia|of\s+(?:professional\s+|industry\s+)?experience|(?:trabajando|programando|desarrollando)|(?:in|en)\s+(?:the\s+)?(?:industry|sector|tech))/i;
const EXPERIENCE_HEAD = /\b(experiencia(?! en)|experience|trayectoria|work history)\b/i;
const EDUCATION_HEAD = /\b(educaci[oó]n|education|formaci[oó]n acad[eé]mica|estudios)\b/i;
const NOW = '(?:present|presente|actualidad|actual|hoy|now|today|current)';
const RANGE = new RegExp(`\\b((?:19|20)\\d{2})\\s*(?:[-–—]|to|a|hasta)\\s*((?:19|20)\\d{2}|${NOW})\\b`, 'gi');

// ¿La frase está dentro de una cita abierta en su línea? Es un testimonio de
// otra persona («Con más de 25 años de experiencia…», en midu.dev), no la suya.
function insideQuote(text: string, index: number): boolean {
  const before = text.slice(text.lastIndexOf('\n', index) + 1, index);
  const open = (before.match(/[“«]/g) ?? []).length - (before.match(/[”»]/g) ?? []).length;
  const straight = (before.match(/"/g) ?? []).length;
  return open > 0 || straight % 2 === 1;
}

export function yearsFromRules(pageText: string, currentYear: number): Inferred<number> {
  for (const stated of pageText.matchAll(new RegExp(YEARS_STATED.source, 'gi'))) {
    const n = Number(stated[1]);
    const at = stated.index ?? 0;
    if (n >= 1 && n <= 50 && !insideQuote(pageText, at)) return { value: n, evidence: snippetAround(pageText, at, stated[0].length), source: 'reglas' };
  }
  const head = EXPERIENCE_HEAD.exec(pageText);
  if (!head) return none();
  let section = pageText.slice(head.index);
  const edu = EDUCATION_HEAD.exec(section.slice(head[0].length));
  if (edu) section = section.slice(0, head[0].length + edu.index);
  const ranges = [...section.matchAll(RANGE)].map((m) => ({ start: Number(m[1]), toNow: !/^\d/.test(m[2]), index: m.index ?? 0, len: m[0].length }));
  const valid = ranges.filter((r) => r.start >= currentYear - 50 && r.start <= currentYear);
  if (!valid.some((r) => r.toNow)) return none(); // sin un puesto que llegue a hoy no se sabe hasta cuándo
  const first = valid.reduce((a, b) => (b.start < a.start ? b : a));
  return { value: currentYear - first.start, evidence: snippetAround(section, first.index, first.len), source: 'reglas' };
}

export function statesRoleEarly(pageText: string, chars = 300): boolean {
  const head = pageText.slice(0, chars);
  return GENERIC_ROLE.test(head) || ROLE_RULES.some(([, re]) => re.test(head));
}

// Lo que propone el modelo, tal cual llega (sin fiarse de nada).
export interface LlmProfileRaw {
  name?: unknown;
  nameEvidence?: unknown;
  role?: unknown;
  roleEvidence?: unknown;
  yearsStated?: unknown;
  careerStartYear?: unknown;
  experienceEvidence?: unknown;
  city?: unknown;
  cityEvidence?: unknown;
  english?: unknown;
  englishEvidence?: unknown;
  modality?: unknown;
  modalityEvidence?: unknown;
  projects?: unknown;
}

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const none = <T,>(): Inferred<T> => ({ value: null, evidence: null, source: null });

// Valida lo que propone el modelo: enumerados cerrados, cita literal en la
// página y la aritmética de los años hecha aquí, no por el modelo.
export function validateLlmProfile(raw: LlmProfileRaw, pageText: string, currentYear: number) {
  const ok = (evidence: unknown) => quoteIsInText(str(evidence), pageText);

  const name: Inferred<string> =
    str(raw.name) && ok(raw.nameEvidence) && quoteIsInText(str(raw.name), pageText)
      ? { value: str(raw.name), evidence: str(raw.nameEvidence), source: 'web' }
      : none();

  const roleValue = str(raw.role);
  const role: Inferred<string> =
    roleValue && (ROLES as readonly string[]).includes(roleValue) && ok(raw.roleEvidence)
      ? { value: roleValue, evidence: str(raw.roleEvidence), source: 'web' }
      : none();

  // El número tiene que estar suelto en la cita: «0» no vale por estar dentro de «2015».
  const hasNumber = (text: string, n: number) => new RegExp(`(^|\\D)${n}(\\D|$)`).test(text);
  let years: Inferred<number> = none();
  const expEv = str(raw.experienceEvidence);
  if (expEv && ok(expEv)) {
    const stated = Number(raw.yearsStated);
    const start = Number(raw.careerStartYear);
    if (Number.isFinite(stated) && stated >= 0 && stated <= 50 && hasNumber(expEv, Math.trunc(stated))) {
      years = { value: Math.trunc(stated), evidence: expEv, source: 'web' };
    } else if (Number.isInteger(start) && start >= currentYear - 50 && start <= currentYear && hasNumber(expEv, start)) {
      years = { value: currentYear - start, evidence: expEv, source: 'web' };
    }
  }

  const city: Inferred<string> =
    str(raw.city) && ok(raw.cityEvidence) ? { value: str(raw.city), evidence: str(raw.cityEvidence), source: 'web' } : none();

  const eng = Number(raw.english);
  const english: Inferred<0 | 1 | 2 | 3> =
    [0, 1, 2, 3].includes(eng) && ok(raw.englishEvidence)
      ? { value: eng as 0 | 1 | 2 | 3, evidence: str(raw.englishEvidence), source: 'web' }
      : none();

  const mod = str(raw.modality);
  const modality: Inferred<'onsite' | 'hybrid' | 'remote'> =
    mod && ['onsite', 'hybrid', 'remote'].includes(mod) && ok(raw.modalityEvidence)
      ? { value: mod as 'onsite' | 'hybrid' | 'remote', evidence: str(raw.modalityEvidence), source: 'web' }
      : none();

  // Proyectos: solo los que se nombran en la página.
  const projects = Array.isArray(raw.projects)
    ? raw.projects
        .map((p) => (typeof p === 'string' ? p : str((p as { name?: unknown })?.name)))
        .filter((n): n is string => !!n && quoteIsInText(n, pageText))
        .slice(0, 12)
    : [];

  return { name, role, years, city, english, modality, projects };
}

export interface LinkLike {
  url: string;
  text: string;
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

// Enlaces a repos del propio usuario: github.com/<usuario>/<repo>.
export function ownRepoLinks(links: LinkLike[], user: string | null): string[] {
  if (!user) return [];
  const set = new Set<string>();
  for (const l of links) {
    try {
      const u = new URL(l.url);
      if (!/^(www\.)?github\.com$/.test(u.hostname)) continue;
      const [owner, repo] = u.pathname.split('/').filter(Boolean);
      if (owner?.toLowerCase() === user.toLowerCase() && repo) set.add(repo.toLowerCase());
    } catch {
      /* enlace no parseable: no cuenta */
    }
  }
  return [...set];
}

const VALUE: Record<CheckStatus, number> = { ok: 1, warn: 0.5, fail: 0, skip: 0 };

export function profileScore(checks: ProfileCheck[]): number | null {
  const run = checks.filter((c) => c.status !== 'skip');
  const total = run.reduce((a, c) => a + c.weight, 0);
  if (!total) return null;
  return Math.round((100 * run.reduce((a, c) => a + c.weight * VALUE[c.status], 0)) / total);
}

const pct = (n: number, d: number) => (d ? Math.round((100 * n) / d) : 0);

export interface ChecksInput {
  targetUrl: string;
  pageText: string;
  links: LinkLike[];
  scraperRan: boolean;
  github: GithubSummary;
  inferred: ProfileReport['inferred'];
  now?: number;
}

export function buildChecks(input: ChecksInput): ProfileCheck[] {
  const { targetUrl, pageText, links, scraperRan, github, inferred } = input;
  const now = input.now ?? Date.now();
  const checks: ProfileCheck[] = [];
  const add = (c: ProfileCheck) => checks.push(c);
  const role = inferred.role.value;
  const codeRole = !role || !NON_CODE_ROLES.has(role);

  // ── La web como carta de presentación ──
  if (!scraperRan) {
    // Sin navegador no hay texto ni enlaces: nada de esto se pudo mirar.
    for (const [id, label] of [
      ['role-first-screen', 'Se entiende a qué se dedica al entrar'],
      ['contact', 'Contacto directo'],
      ['projects', 'Proyectos enlazados'],
    ] as const) {
      add({ id, area: 'web', label, status: 'skip', detail: 'No se pudo abrir la web en un navegador: sin comprobar.', weight: 0 });
    }
  } else {
    add(
      statesRoleEarly(pageText)
        ? { id: 'role-first-screen', area: 'web', label: 'Se entiende a qué se dedica al entrar', status: 'ok', detail: 'El rol aparece en lo primero que se lee.', weight: 3 }
        : {
            id: 'role-first-screen', area: 'web', label: 'Se entiende a qué se dedica al entrar', status: 'fail',
            detail: 'En los primeros 300 caracteres no aparece ningún rol (developer, backend, diseñador…).',
            fix: 'Poner el rol en el titular: «Backend developer · Java y AWS» dice más que «Hola, soy Ana».', weight: 3,
          },
    );

    const mailto = links.some((l) => l.url.startsWith('mailto:'));
    const contactPage = links.some((l) => /contact|contacto|hablemos|escr[ií]beme|get in touch/i.test(`${l.text} ${l.url}`));
    add({
      id: 'contact', area: 'web', label: 'Contacto directo',
      status: mailto ? 'ok' : contactPage ? 'warn' : 'fail',
      detail: mailto ? 'Hay un enlace de correo.' : contactPage ? 'Hay página o formulario de contacto, pero no un correo a un clic.' : 'No se ha encontrado ni correo ni página de contacto.',
      fix: mailto ? undefined : 'Añadir un enlace «mailto:» visible: quien recluta quiere escribir sin rellenar formularios.', weight: 3,
    });

    const linkedin = links.some((l) => /linkedin\.com\/in\//i.test(l.url));
    add({
      id: 'linkedin', area: 'web', label: 'Enlace a LinkedIn', status: linkedin ? 'ok' : 'warn',
      detail: linkedin ? 'Hay enlace al perfil de LinkedIn.' : 'No hay enlace a un perfil de LinkedIn.',
      fix: linkedin ? undefined : 'Enlazar LinkedIn: es lo primero que se cruza con la web.', weight: 1,
    });

    const cv = links.some((l) => /\.pdf($|\?)/i.test(l.url) || /\b(cv|curr[ií]culum|resume|résumé)\b/i.test(l.text));
    add({
      id: 'cv', area: 'web', label: 'CV descargable', status: cv ? 'ok' : 'warn',
      detail: cv ? 'Hay un CV o un PDF enlazado.' : 'No se ha encontrado un CV descargable.',
      fix: cv ? undefined : 'Enlazar el CV en PDF: muchos procesos lo piden aunque haya web.', weight: 1,
    });

    const repoLinks = ownRepoLinks(links, github.username);
    const nProjects = Math.max(repoLinks.length, inferred.projects.length);
    add({
      id: 'projects', area: 'web', label: 'Proyectos enlazados',
      status: nProjects >= 3 ? 'ok' : nProjects > 0 ? 'warn' : 'fail',
      detail: `${nProjects} proyecto${nProjects === 1 ? '' : 's'} identificado${nProjects === 1 ? '' : 's'} en la web (${repoLinks.length} con enlace a su repositorio).`,
      fix: nProjects >= 3 ? undefined : 'Enseñar al menos tres proyectos, cada uno con demo y repositorio: es lo que se mira después del titular.',
      weight: 3,
    });

    if (codeRole) {
      const ghLinked = !!githubUserFromLinks(links.map((l) => l.url));
      add({
        id: 'github-link', area: 'web', label: 'Enlace a GitHub', status: ghLinked ? 'ok' : 'fail',
        detail: ghLinked ? 'Hay enlace al perfil o a los repositorios de GitHub.' : 'No hay ningún enlace a GitHub.',
        fix: ghLinked ? undefined : 'Enlazar GitHub desde la cabecera o el pie: en un perfil técnico se da por hecho.', weight: 2,
      });
    }

    add({
      id: 'experience', area: 'web', label: 'Experiencia clara', status: inferred.years.value != null ? 'ok' : 'warn',
      detail: inferred.years.value != null ? `Se deduce que lleva unos ${inferred.years.value} años.` : 'No se deduce cuánta experiencia tiene.',
      fix: inferred.years.value != null ? undefined : 'Poner fechas en la experiencia o indicar cuántos años lleva: es lo primero que se filtra.', weight: 2,
    });

    add({
      id: 'location', area: 'web', label: 'Ubicación o modalidad', status: inferred.city.value || inferred.modality.value ? 'ok' : 'warn',
      detail: inferred.city.value ? `Se ve dónde está (${inferred.city.value}).` : inferred.modality.value ? 'Se indica en qué modalidad trabaja.' : 'No se ve dónde está ni si trabaja en remoto.',
      fix: inferred.city.value || inferred.modality.value ? undefined : 'Indicar la ciudad o «remoto desde España»: la mitad de las ofertas filtra por ubicación.', weight: 1,
    });
  }

  // ── GitHub ──
  if (github.status === 'ok' && github.profile && github.repos) {
    const p = github.profile;
    const r = github.repos;
    const filled = [p.name, p.bio, p.location].filter(Boolean).length;
    add({
      id: 'gh-profile', area: 'github', label: 'Perfil de GitHub completo', status: filled === 3 ? 'ok' : filled === 2 ? 'warn' : 'fail',
      detail: `${filled} de 3 datos básicos rellenos (nombre, bio, ubicación).`,
      fix: filled === 3 ? undefined : 'Rellenar nombre, bio con el rol y ubicación: GitHub es una segunda portada.', weight: 2,
    });
    add({
      id: 'gh-profile-readme', area: 'github', label: 'README de perfil', status: p.hasProfileReadme ? 'ok' : 'warn',
      detail: p.hasProfileReadme ? 'Hay README de perfil.' : 'No hay README de perfil.',
      fix: p.hasProfileReadme ? undefined : `Crear el repo «${github.username}» con un README: quién es, qué hace y sus 3 proyectos.`, weight: 1,
    });
    const targetHost = hostOf(targetUrl);
    const blogHost = p.blog ? hostOf(p.blog.startsWith('http') ? p.blog : `https://${p.blog}`) : null;
    add({
      id: 'gh-blog', area: 'github', label: 'GitHub enlaza a la web', status: blogHost && targetHost && blogHost === targetHost ? 'ok' : 'warn',
      detail: blogHost ? (blogHost === targetHost ? 'El campo web de GitHub apunta al portafolio.' : `El campo web apunta a ${blogHost}, no a esta web.`) : 'El campo web del perfil está vacío.',
      fix: blogHost === targetHost ? undefined : 'Poner la dirección del portafolio en el campo «Website» de GitHub.', weight: 1,
    });
    const lastPush = r.lastPushAt ? Date.parse(r.lastPushAt) : 0;
    const days = lastPush ? Math.round((now - lastPush) / 86400000) : null;
    add({
      id: 'gh-activity', area: 'github', label: 'Actividad reciente',
      status: r.activeLast90d > 0 ? 'ok' : days != null && days <= 365 ? 'warn' : 'fail',
      detail: r.activeLast90d > 0 ? `${r.activeLast90d} repositorio${r.activeLast90d === 1 ? '' : 's'} con cambios en los últimos 90 días.` : days != null ? `Último cambio hace ${days} días.` : 'Sin repositorios propios.',
      fix: r.activeLast90d > 0 ? undefined : 'Un perfil parado parece abandonado: mantener vivo al menos un proyecto.', weight: 2,
    });
    const checked = r.top.filter((t) => t.hasReadme != null);
    const withReadme = checked.filter((t) => t.hasReadme).length;
    add({
      id: 'gh-readmes', area: 'github', label: 'README en los repos destacados',
      status: !checked.length ? 'skip' : withReadme === checked.length ? 'ok' : withReadme * 2 >= checked.length ? 'warn' : 'fail',
      detail: checked.length ? `${withReadme} de ${checked.length} repos destacados tienen README.` : 'No se pudo mirar ningún README.',
      fix: checked.length && withReadme < checked.length ? `Sin README: ${checked.filter((t) => !t.hasReadme).map((t) => t.name).join(', ')}. Explicar qué es, cómo se arranca y añadir una captura.` : undefined,
      weight: checked.length ? 3 : 0,
    });
    const descPct = pct(r.withDescription, r.own);
    add({
      id: 'gh-descriptions', area: 'github', label: 'Repos con descripción', status: !r.own ? 'skip' : descPct >= 70 ? 'ok' : descPct >= 40 ? 'warn' : 'fail',
      detail: `${r.withDescription} de ${r.own} repos propios (${descPct} %) tienen descripción.`,
      fix: descPct >= 70 ? undefined : 'Una línea de descripción por repo: es lo que se lee en la lista.', weight: r.own ? 2 : 0,
    });
    const demos = r.top.filter((t) => t.homepage).length;
    add({
      id: 'gh-demos', area: 'github', label: 'Demos enlazadas', status: !r.top.length ? 'skip' : demos >= 2 ? 'ok' : demos === 1 ? 'warn' : 'fail',
      detail: `${demos} de ${r.top.length} repos destacados enlazan una demo (campo «Website»).`,
      fix: demos >= 2 ? undefined : 'Publicar una demo de los mejores proyectos y ponerla en el campo «Website» del repo.', weight: r.top.length ? 2 : 0,
    });
    const licPct = pct(r.withLicense, r.own);
    add({
      id: 'gh-licenses', area: 'github', label: 'Licencia en los repos', status: !r.own ? 'skip' : licPct >= 50 ? 'ok' : r.withLicense > 0 ? 'warn' : 'fail',
      detail: `${r.withLicense} de ${r.own} repos propios (${licPct} %) declaran licencia.`,
      fix: licPct >= 50 ? undefined : 'Sin licencia, nadie puede reutilizar el código legalmente: añadir MIT o la que se prefiera.', weight: r.own ? 1 : 0,
    });
    const webStack = new Set(inferred.stack.filter((s) => s.source === 'web').map((s) => s.name));
    const ghStack = stackFromGithubLanguages(r.languages);
    const common = ghStack.filter((s) => webStack.has(s));
    add({
      id: 'gh-coherence', area: 'github', label: 'Lo que dice la web se ve en el código',
      status: !webStack.size || !ghStack.length ? 'skip' : common.length ? 'ok' : 'warn',
      detail: !webStack.size || !ghStack.length ? 'No hay stack suficiente en la web o en GitHub para compararlos.' : common.length ? `Coinciden: ${common.join(', ')}.` : `La web habla de ${[...webStack].slice(0, 4).join(', ')} y GitHub es sobre todo ${ghStack.slice(0, 3).join(', ')}.`,
      fix: common.length || !webStack.size || !ghStack.length ? undefined : 'Destacar en GitHub algún proyecto con las tecnologías que se venden en la web.', weight: webStack.size && ghStack.length ? 2 : 0,
    });
  } else if (codeRole) {
    const reason =
      github.status === 'not-linked' ? 'No se ha encontrado ningún GitHub enlazado.'
      : github.status === 'not-found' ? `El usuario «${github.username}» no existe en GitHub.`
      : github.reason || 'No se pudo consultar GitHub.';
    // No enlazar GitHub ya lo cuenta la comprobación de la web; un fallo de la
    // API no es culpa del perfil: se marca sin comprobar.
    add({ id: 'gh-profile', area: 'github', label: 'Perfil de GitHub', status: 'skip', detail: reason, weight: 0 });
  }

  return checks;
}

export function mergeStack(pageText: string, github: GithubSummary): { name: string; source: 'web' | 'github' }[] {
  const out = new Map<string, 'web' | 'github'>();
  for (const s of detectStackInText(pageText)) out.set(s, 'web');
  if (github.status === 'ok' && github.repos) {
    const fromGh = [...stackFromGithubLanguages(github.repos.languages), ...stackFromTopics(github.repos.top.flatMap((t) => t.topics))];
    for (const s of fromGh) if (!out.has(s)) out.set(s, 'github');
  }
  return [...out].map(([name, source]) => ({ name, source }));
}
