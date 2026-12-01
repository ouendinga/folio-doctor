import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildChecks, profileScore, quoteIsInText, roleFromRules, statesRoleEarly, validateLlmProfile, ownRepoLinks, yearsFromRules } from '../src/lib/profile.ts';
import { githubUserFromLinks, normalizeGithubUser, summarizeGithub, type ApiRepo, type ApiUser } from '../src/lib/github.ts';
import { detectStackInText, stackFromGithubLanguages } from '../src/lib/stack.ts';
import type { GithubSummary, ProfileReport } from '../src/lib/types.ts';

const PAGE = `Ana Pérez
Backend developer · Java y Kubernetes
Vivo en Barcelona y trabajo en remoto.
Experiencia
Acme Corp — Desde 2016 hasta hoy
Inglés: nivel C1 (Cambridge Advanced)
Proyectos: Ticketeo, Rutas Verdes`;

test('la cita tiene que estar en la página (normalizando espacios, tildes y comillas)', () => {
  assert.ok(quoteIsInText('Backend   developer · java', PAGE));
  assert.ok(quoteIsInText('vivo en barcelona', PAGE));
  assert.ok(quoteIsInText('Ingles: nivel C1', PAGE)); // sin tilde
  assert.ok(!quoteIsInText('10 años de experiencia', PAGE));
  assert.ok(!quoteIsInText('', PAGE));
  assert.ok(!quoteIsInText('Ja', PAGE)); // demasiado corta para probar nada
});

test('lo que el modelo no puede citar se descarta', () => {
  const v = validateLlmProfile(
    {
      name: 'Ana Pérez', nameEvidence: 'Ana Pérez',
      role: 'Backend Developer', roleEvidence: 'Backend developer · Java y Kubernetes',
      careerStartYear: 2016, experienceEvidence: 'Desde 2016 hasta hoy',
      city: 'Barcelona', cityEvidence: 'Vivo en Barcelona',
      english: 2, englishEvidence: 'Inglés: nivel C1',
      modality: 'remote', modalityEvidence: 'trabajo en remoto',
      projects: ['Ticketeo', 'Proyecto Fantasma', { name: 'Rutas Verdes' }],
    },
    PAGE,
    2026,
  );
  assert.equal(v.role.value, 'Backend Developer');
  assert.equal(v.years.value, 10); // 2026 − 2016, calculado aquí
  assert.equal(v.city.value, 'Barcelona');
  assert.equal(v.english.value, 2);
  assert.equal(v.modality.value, 'remote');
  assert.deepEqual(v.projects, ['Ticketeo', 'Rutas Verdes']);
});

test('cita inventada, rol fuera de lista o año que no está en la cita: nada', () => {
  const v = validateLlmProfile(
    {
      role: 'Senior Ninja', roleEvidence: 'Backend developer',
      yearsStated: 12, experienceEvidence: 'Desde 2016 hasta hoy', // el 12 no está en la cita
      city: 'Madrid', cityEvidence: 'Vivo en Madrid', // no está en la página
      english: 7, englishEvidence: 'Inglés: nivel C1',
      modality: 'a veces', modalityEvidence: 'trabajo en remoto',
    },
    PAGE,
    2026,
  );
  assert.equal(v.role.value, null);
  assert.equal(v.years.value, null);
  assert.equal(v.city.value, null);
  assert.equal(v.english.value, null);
  assert.equal(v.modality.value, null);
});

test('rol por reglas: la primera mención manda y full stack gana a front/back', () => {
  assert.equal(roleFromRules(PAGE).value, 'Backend Developer');
  assert.equal(roleFromRules('Hola, soy Leo. Full Stack developer (frontend y backend)').value, 'Full-Stack Developer');
  assert.equal(roleFromRules('Hola, soy Leo y me gusta el café').value, null);
  assert.ok(statesRoleEarly(PAGE));
  assert.ok(!statesRoleEarly('Bienvenido a mi rincón de internet. '.repeat(20) + 'developer'));
});

test('usuario de GitHub: el perfil propio pesa más que un repo ajeno', () => {
  assert.equal(
    githubUserFromLinks(['https://github.com/vercel/next.js', 'https://github.com/anaperez', 'https://github.com/anaperez/ticketeo', 'https://github.com/features/actions']),
    'anaperez',
  );
  assert.equal(githubUserFromLinks(['https://gitlab.com/ana', 'https://github.com/sponsors/x']), null);
  assert.equal(normalizeGithubUser('@AnaPerez'), 'anaperez');
  assert.equal(normalizeGithubUser('github.com/anaperez/'), 'anaperez');
  assert.equal(normalizeGithubUser('no vale!'), null);
  assert.deepEqual(ownRepoLinks([{ url: 'https://github.com/anaperez/ticketeo', text: '' }, { url: 'https://github.com/otra/cosa', text: '' }], 'anaperez'), ['ticketeo']);
});

test('stack por reglas: Java no es JavaScript, React no es React Native', () => {
  const s = detectStackInText('Trabajo con Java, React Native y Postgres; algo de C# y C++.');
  assert.ok(s.includes('Java'));
  assert.ok(!s.includes('JavaScript'));
  assert.ok(s.includes('React Native'));
  assert.ok(!s.includes('React'));
  assert.ok(s.includes('PostgreSQL') && s.includes('SQL'));
  assert.ok(s.includes('C#') && s.includes('C++'));
  assert.deepEqual(stackFromGithubLanguages({ HCL: 1, Shell: 2, Dart: 1 }).sort(), ['Bash', 'Flutter', 'Terraform']);
});

const NOW = Date.parse('2026-11-30T12:00:00Z');
const user: ApiUser = { login: 'anaperez', name: 'Ana', bio: null, location: 'Barcelona, Spain', blog: 'anaperez.dev', followers: 3, public_repos: 4, created_at: '2015-01-01T00:00:00Z' };
const repo = (o: Partial<ApiRepo>): ApiRepo => ({
  name: 'x', html_url: 'https://github.com/anaperez/x', description: null, language: 'Java', stargazers_count: 0, homepage: null,
  license: null, topics: [], fork: false, archived: false, pushed_at: '2026-11-01T00:00:00Z', ...o,
});

function inferred(over: Partial<ProfileReport['inferred']> = {}): ProfileReport['inferred'] {
  const none = { value: null, evidence: null, source: null };
  return { name: none, role: { value: 'Backend Developer', evidence: 'x', source: 'web' }, years: none, city: none, english: none, modality: none, projects: [], stack: [], llm: 'ok', ...over };
}

test('resumen de GitHub: cuenta propios, forks, licencias y actividad', () => {
  const g = summarizeGithub(
    user,
    [
      repo({ name: 'ticketeo', stargazers_count: 5, description: 'Venta de entradas', homepage: 'https://ticketeo.app', license: { spdx_id: 'MIT' } }),
      repo({ name: 'viejo', pushed_at: '2024-01-01T00:00:00Z', description: '' }),
      repo({ name: 'forkeado', fork: true }),
      repo({ name: 'rutas', language: 'TypeScript', license: { spdx_id: 'NOASSERTION' } }),
    ],
    new Map([['ticketeo', true], ['viejo', false]]),
    false,
    NOW,
  );
  assert.equal(g.repos!.own, 3);
  assert.equal(g.repos!.forks, 1);
  assert.equal(g.repos!.withLicense, 1); // NOASSERTION no cuenta
  assert.equal(g.repos!.withDescription, 1); // la descripción vacía tampoco
  assert.equal(g.repos!.activeLast90d, 2);
  assert.equal(g.repos!.top[0].name, 'ticketeo'); // primero el que tiene estrellas
  assert.equal(g.repos!.top.find((t) => t.name === 'rutas')!.hasReadme, null); // no se miró: null, no false
});

test('sin navegador, las comprobaciones de la web quedan sin hacer (no aprobadas)', () => {
  const gh: GithubSummary = { status: 'not-linked', username: null };
  const checks = buildChecks({ targetUrl: 'https://anaperez.dev', pageText: '', links: [], scraperRan: false, github: gh, inferred: inferred(), now: NOW });
  assert.ok(checks.every((c) => c.status === 'skip'));
  assert.equal(profileScore(checks), null);
});

test('si GitHub agota el cupo, no se castiga al perfil', () => {
  const gh: GithubSummary = { status: 'rate-limited', username: 'anaperez', reason: 'cupo' };
  const checks = buildChecks({
    targetUrl: 'https://anaperez.dev', pageText: PAGE, scraperRan: true, github: gh, inferred: inferred(), now: NOW,
    links: [{ url: 'mailto:ana@anaperez.dev', text: 'Escríbeme' }, { url: 'https://github.com/anaperez', text: 'GitHub' }],
  });
  const ghChecks = checks.filter((c) => c.area === 'github');
  assert.ok(ghChecks.length > 0 && ghChecks.every((c) => c.status === 'skip'));
  assert.equal(checks.find((c) => c.id === 'contact')!.status, 'ok');
  assert.equal(checks.find((c) => c.id === 'github-link')!.status, 'ok');
});

test('perfil de GitHub con huecos: cada hueco sale con su arreglo', () => {
  const g = summarizeGithub(user, [repo({ name: 'ticketeo' }), repo({ name: 'rutas' })], new Map([['ticketeo', false], ['rutas', false]]), false, NOW);
  const checks = buildChecks({
    targetUrl: 'https://anaperez.dev', pageText: PAGE, scraperRan: true, github: g, now: NOW,
    links: [{ url: 'https://github.com/anaperez', text: 'GitHub' }],
    inferred: inferred({ stack: [{ name: 'Kubernetes', source: 'web' }] }),
  });
  const by = (id: string) => checks.find((c) => c.id === id)!;
  assert.equal(by('gh-readmes').status, 'fail');
  assert.match(by('gh-readmes').fix!, /ticketeo/);
  assert.equal(by('gh-blog').status, 'ok'); // "anaperez.dev" sin https cuenta
  assert.equal(by('gh-profile').status, 'warn'); // falta la bio
  assert.equal(by('gh-coherence').status, 'warn'); // la web dice Kubernetes, GitHub es Java
  assert.equal(by('contact').status, 'fail');
  const score = profileScore(checks)!;
  assert.ok(score > 0 && score < 100);
});

// Años por reglas (sin modelo): cada forma, su prueba; y lo que NO debe contar.
test('años por reglas: frase explícita en castellano y en inglés', () => {
  const es = yearsFromRules('Ingeniero de software con más de 15 años de experiencia. Con sede en Barcelona.', 2026);
  assert.equal(es.value, 15);
  assert.equal(es.source, 'reglas');
  assert.ok(es.evidence?.includes('15 años de experiencia'));
  assert.equal(yearsFromRules('Senior engineer with 10+ years of experience building APIs', 2026).value, 10);
  assert.equal(yearsFromRules('8 years in the industry', 2026).value, 8);
});

test('años por reglas: fechas de la sección de experiencia que llegan a hoy', () => {
  const page = `Brittany\nExperience\n2024 — Present Klaviyo\n2018 — 2024 Upstatement\n2016 — 2017 Apple\nEducation\n2012 — 2016 Northeastern`;
  const r = yearsFromRules(page, 2026);
  assert.equal(r.value, 10); // desde 2016, la educación no cuenta
  assert.ok(r.evidence?.includes('2016'));
  assert.equal(yearsFromRules('Experiencia\nAcme, 2019 - actualidad', 2026).value, 7);
});

test('años por reglas: sin puesto que llegue a hoy, ni copyright, no hay años', () => {
  assert.equal(yearsFromRules('Experiencia\n2015 — 2018 Acme\n2018 — 2020 Beta', 2026).value, null);
  assert.equal(yearsFromRules('Proyectos\n© 2019-2026 Ana', 2026).value, null);
  assert.equal(yearsFromRules('Tengo experiencia en React y 3 años programando', 2026).value, 3);
  assert.equal(yearsFromRules('Experiencia en React', 2026).value, null);
});

test('años: la cita de un testimonio no son los años de la persona, y el «0» de «2015» no es un número', () => {
  const page = 'Midu\nTestimonios\n“Con más de 25 años de experiencia como programador backend, me encantó el curso” — Ana\nYo llevo 12 años programando';
  assert.equal(yearsFromRules(page, 2026).value, 12);
  assert.equal(yearsFromRules('“Más de 25 años de experiencia” — un alumno', 2026).value, null);
  const v = validateLlmProfile({ yearsStated: 0, careerStartYear: 2015, experienceEvidence: 'July — Dec 2015' }, 'Experience\nJuly — Dec 2015 Apple', 2026);
  assert.equal(v.years.value, 11); // por el año de inicio, no por un «0» que no está
  const v2 = validateLlmProfile({ yearsStated: 0, experienceEvidence: 'Feb. 2024 – hoy' }, 'Feb. 2024 – hoy', 2026);
  assert.equal(v2.years.value, null);
});
