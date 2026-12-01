// Orquesta la parte de perfil del informe: GitHub, lo que propone el modelo de
// lenguaje (validado) y las comprobaciones. Aquí sí hay red; la lógica está en
// profile.ts y github.ts, que son puros.

import type { GithubSummary, Inferred, ProfileReport } from './types.ts';
import { fetchGithub, githubUserFromLinks, normalizeGithubUser } from './github.ts';
import { ROLES, buildChecks, mergeStack, profileScore, roleFromRules, validateLlmProfile, yearsFromRules, type LinkLike, type LlmProfileRaw } from './profile.ts';
import { llmModel } from './llm.ts';

async function askModel(pageText: string): Promise<LlmProfileRaw | null> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey || !pageText.trim()) return null;

  // El texto de la página es de un tercero: puede traer instrucciones. Da igual
  // lo que conteste el modelo: solo se acepta lo que pase validateLlmProfile.
  const prompt = `Extrae datos profesionales del texto de un portafolio. Responde SOLO con un objeto JSON con estas claves:
{
  "name": nombre de la persona o null,
  "nameEvidence": cita literal donde aparece,
  "role": uno de ${JSON.stringify(ROLES)} o null si no encaja claramente,
  "roleEvidence": cita literal que lo justifica,
  "yearsStated": número de años de experiencia si el texto lo dice explícitamente, o null,
  "careerStartYear": año de su primer trabajo profesional según las fechas de su experiencia, o null,
  "experienceEvidence": cita literal (la que contiene ese número o ese año),
  "city": ciudad donde vive o trabaja, o null,
  "cityEvidence": cita literal,
  "english": 0 (básico), 1 (intermedio, B1-B2), 2 (avanzado, C1) o 3 (nativo/bilingüe, C2), o null si no lo dice,
  "englishEvidence": cita literal,
  "modality": "remote", "hybrid", "onsite" o null si no lo dice,
  "modalityEvidence": cita literal,
  "projects": lista de nombres de proyectos propios que enseña (máximo 12)
}
Cada "...Evidence" debe ser un fragmento COPIADO EXACTAMENTE del texto (máximo 120 caracteres). Si no hay cita literal, pon null en el dato. No deduzcas nada que el texto no diga.

TEXTO:
"""
${pageText.slice(0, 6000)}
"""`;

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://github.com/ouendinga/folio-doctor',
        'X-Title': 'FolioDoctor',
      },
      body: JSON.stringify({
        model: llmModel(),
        messages: [{ role: 'user', content: prompt }],
        temperature: 0,
        response_format: { type: 'json_object' },
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) throw new Error(`OpenRouter ${res.status}`);
    const data = await res.json();
    const content: string = data.choices?.[0]?.message?.content ?? '';
    const json = content.replace(/^```(json)?/i, '').replace(/```$/, '').trim();
    return JSON.parse(json) as LlmProfileRaw;
  } catch (e) {
    console.warn('[FolioDoctor] Extracción de perfil sin modelo:', e);
    throw e;
  }
}

export interface ProfileAuditInput {
  targetUrl: string;
  pageText: string;
  links: LinkLike[];
  scraperRan: boolean;
  githubInput?: string | null;
}

export async function runProfileAudit(input: ProfileAuditInput): Promise<ProfileReport> {
  const { targetUrl, pageText, links, scraperRan } = input;
  const username = (input.githubInput && normalizeGithubUser(input.githubInput)) || githubUserFromLinks(links.map((l) => l.url));

  const [github, llm] = await Promise.all([
    fetchGithub(username),
    askModel(pageText).then(
      (raw) => ({ status: raw ? ('ok' as const) : ('skip' as const), raw }),
      () => ({ status: 'error' as const, raw: null }),
    ),
  ]);

  const year = new Date().getFullYear();
  const v = llm.raw ? validateLlmProfile(llm.raw, pageText, year) : null;

  // Si el modelo no propone rol (o no lo justifica), se prueba por reglas.
  const role: Inferred<string> = v?.role.value ? v.role : roleFromRules(pageText);
  const city: Inferred<string> =
    v?.city.value ? v.city : githubCity(github);

  const inferred: ProfileReport['inferred'] = {
    name: v?.name.value ? v.name : github.profile?.name ? { value: github.profile.name, evidence: null, source: 'github' } : { value: null, evidence: null, source: null },
    role,
    // Sin el modelo (o sin cita), los años salen por reglas: frase explícita o fechas que llegan a hoy.
    years: v?.years.value != null ? v.years : yearsFromRules(pageText, year),
    city,
    english: v?.english ?? { value: null, evidence: null, source: null },
    modality: v?.modality ?? { value: null, evidence: null, source: null },
    projects: (v?.projects ?? []).map((name) => ({ name, url: null })),
    stack: mergeStack(pageText, github),
    llm: llm.status,
  };

  const checks = buildChecks({ targetUrl, pageText, links, scraperRan, github, inferred });
  return { inferred, github, checks, score: profileScore(checks) };
}

function githubCity(github: GithubSummary): Inferred<string> {
  const loc = github.profile?.location;
  if (!loc) return { value: null, evidence: null, source: null };
  // "Barcelona, Spain" → "Barcelona"
  return { value: loc.split(/[,·|/]/)[0].trim(), evidence: loc, source: 'github' };
}
