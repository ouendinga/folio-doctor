// Lectura de mercado: cruza el perfil con los datos del Tech Career Report 2026
// de Manfred (CC BY-NC 4.0). Todo es aritmética sobre cifras publicadas; aquí no
// decide ningún modelo de lenguaje.
//
// Las fórmulas son nuestras y están a la vista (tensión = % ofertas / % talento,
// mediana agrupada, percentil interpolado). No se replica el índice de Manfred:
// usamos sus datos, citados, no su método.
//
// Módulo puro (sin imports de Next ni del navegador) para poder probarlo con
// `node --test` y usarlo igual en el cliente.

export type ExpBucket = '<2' | '2-5' | '5-10' | '>10';
export type Modality = 'onsite' | 'hybrid' | 'remote';
export type EnglishLevel = 0 | 1 | 2 | 3;

export const EXP_BUCKETS: ExpBucket[] = ['<2', '2-5', '5-10', '>10'];
export const EXP_LABELS: Record<ExpBucket, string> = {
  '<2': 'Menos de 2 años',
  '2-5': 'De 2 a 4 años',
  '5-10': 'De 5 a 9 años',
  '>10': '10 años o más',
};
export const ENGLISH_LABELS = ['Básico (A2)', 'Intermedio (B1-B2)', 'Avanzado (C1)', 'Nativo o bilingüe (C2)'];
export const MODALITY_LABELS: Record<Modality, string> = { onsite: 'Presencial', hybrid: 'Híbrido', remote: 'Remoto' };

type Row3 = [string, number, number];

export interface MarketData {
  meta: { source: string; url: string; license: string; licenseUrl: string; edition: string; extractedAt: string };
  talent: {
    salaryBands: string[];
    salary: Record<ExpBucket, Record<string, number[]>>;
    cobra: Record<ExpBucket, Record<string, number[] | null>>; // null = muestra pequeña
    roles: [string, number][];
    english: [string, number[]][];
    expShare: [string, number][];
    techByArea: Record<string, [string, number, number[]][]>;
  };
  offers: {
    totals: { offers: number; agentsX: number };
    level: Row3[];
    cities: [string, number, number | null][];
    ccaa: [string, number, number | null][];
    modality: Record<Modality, [number, number, number]>;
    skills: Row3[];
    size: Row3[];
    salaryYears: { years: string[]; rows: [string, number[], number[]][] };
  };
  cross: {
    roles: [string, number | null, number][];
    tech: Row3[];
    tiers: [string, string, number, number, number][];
    tiersTotal: Record<string, [number, number]>;
    tiersTail: Record<string, [number, number]>;
    eng: [string, number, number, boolean][];
    remote: [string, number, number, number][];
    offerYears: number[];
  };
}

// Segunda opinión: encuesta de Stack Overflow 2025, quien responde desde España
// (ODbL 1.0). Muestra mucho menor que la de Manfred: se enseña con su n.
export interface SoCell {
  n: number;
  p25: number;
  p50: number;
  p75: number;
}
export interface SoData {
  meta: { source: string; url: string; license: string; licenseUrl: string; edition: string; respondentsSpain: number; withSalarySpain: number; method: string };
  byRole: Record<string, Record<ExpBucket, SoCell | null>>;
  allDevs: Record<ExpBucket, SoCell | null>;
  tech: Record<string, number>;
  workMode: Record<Modality, number>;
}

export interface SecondOpinion {
  source: string;
  url: string;
  license: string;
  licenseUrl: string;
  scope: 'rol' | 'todos'; // si no hay muestra de ese rol, la de todos los perfiles
  cell: SoCell;
  small: boolean; // menos de 30 respuestas: orientativo
}

export function secondOpinion(so: SoData, role: string, exp: ExpBucket): SecondOpinion | null {
  const own = so.byRole[role]?.[exp] ?? null;
  const cell = own ?? so.allDevs[exp] ?? null;
  if (!cell) return null;
  return {
    source: so.meta.source,
    url: so.meta.url,
    license: so.meta.license,
    licenseUrl: so.meta.licenseUrl,
    scope: own ? 'rol' : 'todos',
    cell,
    small: cell.n < 30,
  };
}

// Los roles del talento (encuesta de Manfred) y los de las ofertas (TheirStack)
// no usan la misma lista. Este cruce es nuestro; los dos roles sin pareja se
// quedan sin lectura de tensión en vez de inventarles una.
export const TALENT_TO_OFFER_ROLE: Record<string, string | null> = {
  'Backend Developer': 'Backend',
  'Frontend Developer': 'Frontend',
  'Full-Stack Developer': 'Full Stack',
  'Software Architect': 'Software Architect',
  'Mobile Developer': 'Mobile',
  'DevOps & SRE': 'DevOps / SRE',
  'Data Scientist': 'Data Scientist',
  'Engineering Management': 'Engineering Manager',
  'Data Engineer': 'Data Engineer',
  'Data Analyst & BI': 'Data Analyst',
  'Tech Lead': 'Tech Lead',
  'Product Design (UI/UX)': 'Product Design / UX',
  'QA & Testing': 'QA',
  'Product Manager': 'Product Manager',
  'ML Engineer': 'IA',
  SysAdmin: 'SysAdmin',
  'Security Engineer': 'Seguridad',
  'Project & Delivery Manager': null,
  'Scrum Master & Agile Coach': null,
};

// Áreas de tecnología del informe que tocan a cada rol (para proponer qué
// aprender). Cruce nuestro.
const ROLE_AREAS: Record<string, string[]> = {
  'Backend Developer': ['Backend', 'Sistemas'],
  'Frontend Developer': ['Frontend'],
  'Full-Stack Developer': ['Backend', 'Frontend', 'Sistemas'],
  'Software Architect': ['Backend', 'Sistemas'],
  'Mobile Developer': ['Mobile'],
  'DevOps & SRE': ['Sistemas'],
  'Data Scientist': ['Datos', 'IA'],
  'Data Engineer': ['Datos', 'Sistemas'],
  'Data Analyst & BI': ['Datos'],
  'ML Engineer': ['IA', 'Datos'],
  'Tech Lead': ['Backend', 'Sistemas'],
  'Engineering Management': ['Sistemas'],
  SysAdmin: ['Sistemas'],
  'Security Engineer': ['Sistemas'],
  'QA & Testing': ['Backend', 'Frontend'],
};

// Nombres que el informe escribe de dos maneras.
const CANONICAL_TECH: Record<string, string> = { NodeJS: 'Node.js', 'Microsoft Azure': 'Azure', 'Angular2+': 'Angular' };
export const canonicalTech = (name: string) => CANONICAL_TECH[name] ?? name;

export const roles = (data: MarketData) => Object.keys(data.talent.salary['>10']);

export function bucketForYears(years: number): ExpBucket {
  if (years < 2) return '<2';
  if (years < 5) return '2-5';
  if (years < 10) return '5-10';
  return '>10';
}

export type TensionVerdict = 'tension' | 'equilibrio' | 'saturado';

// Umbral nuestro: ±15 % alrededor de 1× cuenta como equilibrio. Manfred avisa de
// que el índice "marca dirección y orden, no una proporción exacta"; por eso no
// afinamos más.
export function tensionVerdict(t: number): TensionVerdict {
  if (t >= 1.15) return 'tension';
  if (t <= 0.85) return 'saturado';
  return 'equilibrio';
}

export function tension(offersPct: number | null | undefined, talentPct: number | null | undefined): number | null {
  if (offersPct == null || !talentPct) return null;
  return offersPct / talentPct;
}

// Límites de las franjas "20–30K" … ">80K". La última no tiene techo.
export function bandEdges(bands: string[]): number[] {
  const edges: number[] = [];
  for (const b of bands) {
    const nums = (b.match(/\d+/g) || []).map((n) => Number(n) * 1000);
    // ">80K" no añade límite: su suelo ya es el techo de la franja anterior.
    if (b.startsWith('>')) continue;
    if (nums.length === 2) {
      if (!edges.length) edges.push(nums[0]);
      edges.push(nums[1]);
    }
  }
  return edges; // n franjas cerradas → n+1 límites; la abierta empieza en el último
}

// Mediana agrupada: dentro de la franja que cruza el 50 %, se reparte en línea
// recta. Si cae en la franja abierta (>80K) no hay techo con que interpolar.
export function groupedMedian(pcts: number[], edges: number[]): { value: number | null; openTop: boolean } {
  const total = pcts.reduce((a, b) => a + b, 0);
  if (!total) return { value: null, openTop: false };
  let cum = 0;
  for (let i = 0; i < pcts.length; i++) {
    const share = (pcts[i] / total) * 100;
    if (cum + share >= 50) {
      if (i >= edges.length - 1) return { value: edges[edges.length - 1], openTop: true };
      const lo = edges[i];
      const hi = edges[i + 1];
      const v = lo + ((50 - cum) / (share || 1)) * (hi - lo);
      return { value: Math.round(v / 100) * 100, openTop: false };
    }
    cum += share;
  }
  return { value: null, openTop: false };
}

const PCTS = [10, 25, 50, 75, 90];

// Percentil de un salario frente a P10…P90, interpolando en línea recta.
export function percentileOf(value: number, q: number[]): { p: number; outside: 'below' | 'above' | null } {
  if (value < q[0]) return { p: 10, outside: 'below' };
  if (value > q[4]) return { p: 90, outside: 'above' };
  for (let i = 0; i < 4; i++) {
    if (value <= q[i + 1]) {
      const span = q[i + 1] - q[i] || 1;
      return { p: Math.round(PCTS[i] + ((PCTS[i + 1] - PCTS[i]) * (value - q[i])) / span), outside: null };
    }
  }
  return { p: 90, outside: null };
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

// Rol y experiencia pueden faltar: la lectura enseña lo que no depende de ellos
// en vez de esperar a que la persona los elija.
export interface MarketProfile {
  role: string | null;
  exp: ExpBucket | null;
  city: string | null;
  english: EnglishLevel | null;
  modality: Modality | null;
  stack: string[];
  salary: number | null; // nunca sale del navegador
}

export interface TechReading {
  name: string;
  talentPct: number | null;
  offersPct: number | null;
  tension: number | null;
  verdict: TensionVerdict | null;
  trendPts: number | null; // puntos ganados o perdidos en ofertas en un año
  soPct?: number | null; // % de quien responde desde España en Stack Overflow que la usa
}

export interface Suggestion {
  id: string;
  title: string;
  detail: string;
}

export interface MarketReading {
  role: {
    name: string;
    offerRole: string | null;
    talentPct: number | null;
    offersPct: number | null;
    tension: number | null;
    verdict: TensionVerdict | null;
    offerMedian: number | null; // mediana ofertada del rol (2026)
  } | null;
  experience: {
    bucket: ExpBucket;
    talentPct: number;
    offersPct: number; // % de ofertas que piden ese tramo (entre las que dicen años)
    levelName: string;
    levelMedian: number;
  } | null;
  salary: {
    bands: string[];
    askPcts: number[]; // % del talento de la casilla que pide cada franja
    mostCommonBand: number;
    askMedian: { value: number | null; openTop: boolean };
    askOver50kPct: number;
    earn: number[] | null; // P10…P90 de lo que cobra hoy la casilla
    englishAsk: number | null; // mediana que pide el tramo con su nivel de inglés
    yours: { value: number; percentile: { p: number; outside: 'below' | 'above' | null } | null } | null;
  } | null; // solo con rol y experiencia: es «la casilla»
  city: { name: string; offers: number; median: number | null } | null;
  english: { level: EnglishLevel | null; writtenInEnglishPct: number; asksEnglishPct: number; noEnglishPct: number; medians: [number, number, number] };
  modality: { yours: Modality | null; talentPrefPct: Record<Modality, number>; offersPct: Record<Modality, number>; offersMedian: Record<Modality, number> };
  stack: TechReading[];
  tiers: { tier: number; name: string; lo: number; mid: number; hi: number; withVariable: [number, number] | null }[];
  suggestions: Suggestion[];
  secondOpinion: SecondOpinion | null;
}

const LEVEL_FOR_BUCKET: Record<ExpBucket, number> = { '<2': 0, '2-5': 1, '5-10': 2, '>10': 3 };

export function techCatalog(data: MarketData): TechReading[] {
  const map = new Map<string, TechReading>();
  const get = (raw: string) => {
    const name = canonicalTech(raw);
    if (!map.has(name)) map.set(name, { name, talentPct: null, offersPct: null, tension: null, verdict: null, trendPts: null });
    return map.get(name)!;
  };
  for (const area of Object.values(data.talent.techByArea)) for (const [n, talent] of area) get(n).talentPct = talent;
  for (const [n, talent, offers] of data.cross.tech) {
    const t = get(n);
    t.talentPct = talent;
    t.offersPct = offers;
  }
  for (const [n, offers, trend] of data.offers.skills) {
    const t = get(n);
    t.offersPct ??= offers;
    t.trendPts = trend;
  }
  for (const t of map.values()) {
    t.tension = tension(t.offersPct, t.talentPct);
    t.verdict = t.tension == null ? null : tensionVerdict(t.tension);
  }
  return [...map.values()];
}

const fmtPct = (n: number) => `${n.toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`;
const fmtEur = (n: number) => `${n.toLocaleString('es-ES')} €`;
const fmtX = (n: number) => `${n.toLocaleString('es-ES', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}×`;

export function readMarket(data: MarketData, profile: MarketProfile, extra: { so?: SoData } = {}): MarketReading {
  const { talent, offers, cross } = data;
  const role = profile.role;
  const exp = profile.exp;

  // Rol
  const offerRole = role ? (TALENT_TO_OFFER_ROLE[role] ?? null) : null;
  const roleRow = offerRole ? cross.roles.find((r) => r[0] === offerRole) : undefined;
  const roleTension = roleRow ? tension(roleRow[2], roleRow[1]) : null;
  const salaryRow = offerRole ? offers.salaryYears.rows.find((r) => r[0] === offerRole) : undefined;

  // Experiencia
  const li = exp ? LEVEL_FOR_BUCKET[exp] : null;
  const level = li != null ? offers.level[li] : null;

  // Salario: la casilla es rol + experiencia; sin las dos no hay casilla.
  let salary: MarketReading['salary'] = null;
  if (role && exp && li != null) {
    const askPcts = talent.salary[exp]?.[role] ?? [];
    const earn = talent.cobra[exp]?.[role] ?? null;
    salary = {
      bands: talent.salaryBands,
      askPcts,
      mostCommonBand: askPcts.length ? askPcts.indexOf(Math.max(...askPcts)) : -1,
      askMedian: groupedMedian(askPcts, bandEdges(talent.salaryBands)),
      askOver50kPct: Math.round(askPcts.slice(3).reduce((a, b) => a + b, 0) * 10) / 10,
      earn,
      englishAsk: profile.english == null ? null : (talent.english[li]?.[1]?.[profile.english] ?? null),
      yours:
        profile.salary && profile.salary > 0
          ? { value: profile.salary, percentile: earn ? percentileOf(profile.salary, earn) : null }
          : null,
    };
  }

  // Ciudad
  let city: MarketReading['city'] = null;
  if (profile.city) {
    const row = offers.cities.find((c) => norm(c[0]) === norm(profile.city!));
    if (row) city = { name: row[0], offers: row[1], median: row[2] };
  }

  // Inglés y modalidad
  const [inEnglish, asksEnglish, noEnglish] = cross.eng;
  const pref = cross.remote[0];

  // Stack
  const catalog = techCatalog(data);
  const mine = new Set(profile.stack.map(canonicalTech));
  const stack = catalog
    .filter((t) => mine.has(t.name))
    .map((t) => (extra.so ? { ...t, soPct: extra.so.tech[t.name] ?? null } : t));

  // Tiers por tipo de empresa (perfil senior, salario base)
  const tiers = cross.tiers.map(([t, name, lo, mid, hi]) => ({
    tier: Number(t),
    name,
    lo,
    mid,
    hi,
    withVariable: cross.tiersTotal[t] ?? null,
  }));

  const reading: MarketReading = {
    role: !role ? null : {
      name: role,
      offerRole,
      talentPct: roleRow?.[1] ?? null,
      offersPct: roleRow?.[2] ?? null,
      tension: roleTension,
      verdict: roleTension == null ? null : tensionVerdict(roleTension),
      offerMedian: salaryRow ? salaryRow[1][salaryRow[1].length - 1] : null,
    },
    experience:
      exp && li != null && level
        ? { bucket: exp, talentPct: talent.expShare[li][1], offersPct: cross.offerYears[li], levelName: level[0], levelMedian: level[1] }
        : null,
    salary,
    city,
    english: {
      level: profile.english,
      writtenInEnglishPct: inEnglish[1],
      asksEnglishPct: asksEnglish[1],
      noEnglishPct: noEnglish[1],
      medians: [inEnglish[2], asksEnglish[2], noEnglish[2]],
    },
    modality: {
      yours: profile.modality,
      talentPrefPct: { remote: pref[1], hybrid: pref[2], onsite: pref[3] },
      offersPct: { remote: offers.modality.remote[0], hybrid: offers.modality.hybrid[0], onsite: offers.modality.onsite[0] },
      offersMedian: { remote: offers.modality.remote[1], hybrid: offers.modality.hybrid[1], onsite: offers.modality.onsite[1] },
    },
    stack,
    tiers,
    suggestions: [],
    secondOpinion: extra.so && role && exp ? secondOpinion(extra.so, role, exp) : null,
  };
  reading.suggestions = suggestionsFor(data, profile, reading, catalog);
  return reading;
}

// Qué mejorar, sacado de los datos: cada propuesta lleva su cifra y su origen.
function suggestionsFor(data: MarketData, profile: MarketProfile, r: MarketReading, catalog: TechReading[]): Suggestion[] {
  const out: Suggestion[] = [];
  const mine = new Set(profile.stack.map(canonicalTech));

  // 1. Tecnologías de su área con más ofertas que talento que no figuran en el perfil.
  const areas = profile.role ? (ROLE_AREAS[profile.role] ?? []) : [];
  const areaTechs = new Set(areas.flatMap((a) => (data.talent.techByArea[a] ?? []).map(([n]) => canonicalTech(n))));
  const hot = catalog
    .filter((t) => !mine.has(t.name) && t.verdict === 'tension' && areaTechs.has(t.name))
    .sort((a, b) => b.tension! - a.tension!)
    .slice(0, 2);
  for (const t of hot) {
    out.push({
      id: `tech-${t.name}`,
      title: `Aprender ${t.name}`,
      detail: `La piden el ${fmtPct(t.offersPct!)} de las ofertas y solo la usa el ${fmtPct(t.talentPct!)} del talento (${fmtX(t.tension!)}).`,
    });
  }

  // 2. Lo que crece en las ofertas y no aparece en el perfil.
  const rising = data.offers.skills
    .filter(([n, , trend]) => trend >= 2.5 && !mine.has(canonicalTech(n)) && !hot.some((h) => h.name === canonicalTech(n)))
    .slice(0, 1);
  for (const [n, offersPct, trend] of rising) {
    out.push({
      id: `trend-${n}`,
      title: `Añadir ${n} al perfil, si se usa`,
      detail: `Aparece en el ${fmtPct(offersPct)} de las ofertas y ha ganado ${trend.toLocaleString('es-ES')} puntos en un año.`,
    });
  }

  // 3. Inglés por debajo de C1.
  if (profile.english != null && profile.english < 2) {
    const [inEnglish, asks, none] = r.english.medians;
    out.push({
      id: 'english',
      title: 'Subir el inglés a C1',
      detail: `El ${fmtPct(r.english.writtenInEnglishPct)} de las ofertas está escrita en inglés y otro ${fmtPct(r.english.asksEnglishPct)} lo pide. Mediana ofertada: ${fmtEur(asks)} si piden inglés frente a ${fmtEur(none)} si no (las escritas en inglés, ${fmtEur(inEnglish)}, publican poco salario).`,
    });
  }

  // 4. Salario por debajo de la casilla.
  const y = r.salary?.yours;
  if (y?.percentile && y.percentile.p <= 25 && r.salary?.earn) {
    out.push({
      id: 'salary-low',
      title: 'Revisar el salario',
      detail: `Con ${fmtEur(y.value)} queda ${y.percentile.outside === 'below' ? 'por debajo del percentil 10' : `en el percentil ${y.percentile.p}`} de lo que cobra hoy ese rol con esa experiencia (mediana ${fmtEur(r.salary.earn[2])}).`,
    });
  }

  // 5. Rol saturado: el camino con más tensión dentro de lo cercano.
  if (r.role?.verdict === 'saturado') {
    out.push({
      id: 'role-saturated',
      title: 'El rol tiene más talento que ofertas',
      detail: `Es el ${fmtPct(r.role.talentPct!)} del talento y el ${fmtPct(r.role.offersPct!)} de las ofertas (${fmtX(r.role.tension!)}). Lo que ayuda a destacar: proyectos con demo, especialidad o tecnologías con tensión.`,
    });
  }

  return out;
}

// ── Panorama: lo que no depende del perfil ──
// Sirve para situarse aunque falten datos del perfil, como el propio informe:
// todos los roles, la escala del rol por experiencia y su evolución.

export interface RoleRow {
  role: string; // rol del talento (encuesta)
  offerRole: string;
  talentPct: number | null;
  offersPct: number;
  tension: number | null;
  verdict: TensionVerdict | null;
  offerMedian: number | null; // mediana ofertada 2026, si el informe la da
}

// Roles con pareja en las ofertas, de más a menos tensión (los sin dato, al final).
export function rolesBoard(data: MarketData): RoleRow[] {
  const out: RoleRow[] = [];
  for (const role of roles(data)) {
    const offerRole = TALENT_TO_OFFER_ROLE[role];
    const row = offerRole ? data.cross.roles.find((r) => r[0] === offerRole) : undefined;
    if (!offerRole || !row) continue;
    const t = tension(row[2], row[1]);
    const sal = data.offers.salaryYears.rows.find((r) => r[0] === offerRole);
    out.push({
      role,
      offerRole,
      talentPct: row[1],
      offersPct: row[2],
      tension: t,
      verdict: t == null ? null : tensionVerdict(t),
      offerMedian: sal ? sal[1][sal[1].length - 1] : null,
    });
  }
  return out.sort((a, b) => (b.tension ?? -1) - (a.tension ?? -1));
}

export interface LadderStep {
  bucket: ExpBucket;
  earn: number[] | null; // P10…P90 de lo que cobra hoy el talento de ese rol en ese tramo
  askMedian: { value: number | null; openTop: boolean }; // lo que pide para cambiar
  levelName: string; // nivel equivalente en las ofertas (no separa rol)
  levelMedian: number;
}

// El rol en los cuatro tramos de experiencia: lo que cobra, lo que pide y lo
// que se ofrece. No necesita saber los años: los enseña todos.
export function roleLadder(data: MarketData, role: string): LadderStep[] {
  const edges = bandEdges(data.talent.salaryBands);
  return EXP_BUCKETS.map((b) => {
    const level = data.offers.level[LEVEL_FOR_BUCKET[b]];
    return {
      bucket: b,
      earn: data.talent.cobra[b]?.[role] ?? null,
      askMedian: groupedMedian(data.talent.salary[b]?.[role] ?? [], edges),
      levelName: level[0],
      levelMedian: level[1],
    };
  });
}

// Mediana ofertada del rol año a año (2026 va marcado con * en el informe: año en curso).
export function roleOfferTrend(data: MarketData, role: string): { offerRole: string; years: string[]; medians: number[] } | null {
  const offerRole = TALENT_TO_OFFER_ROLE[role];
  const row = offerRole ? data.offers.salaryYears.rows.find((r) => r[0] === offerRole) : undefined;
  return offerRole && row ? { offerRole, years: data.offers.salaryYears.years, medians: row[1] } : null;
}

// ── Referencia oficial: INE (CC BY 4.0) y Eurostat (reutilización citando) ──
// Ganancia bruta anual 2022 de toda la plantilla asalariada: no distingue rol ni
// experiencia y llega con retraso. Sirve para situar, no para afinar.
interface Dist {
  mean: number;
  p10: number;
  q1: number;
  median: number;
  q3: number;
  p90: number;
}
export interface OfficialData {
  ine: {
    source: string;
    url: string;
    license: string;
    licenseUrl: string;
    year: number;
    occupation: string;
    allOccupations: { annualMean: number; annualMedian: number };
    extra: { ticDistribution: Dist; allOccupationsDistribution: Dist; ticTechnicians?: Dist & { occupation: string } };
  };
  eurostat: { source: string; url: string; license: string; licenseUrl: string; year: number; occupation: string; spain: number; eu27: number; countries: [string, string, number][] };
}

export interface OfficialReading {
  ine: {
    year: number;
    source: string;
    url: string;
    licenseUrl: string;
    occupation: string;
    quantiles: number[]; // P10, P25, P50, P75, P90
    mean: number;
    allMedian: number;
    yours: { p: number; outside: 'below' | 'above' | null } | null;
  };
  europe: { year: number; source: string; url: string; licenseUrl: string; spain: number; eu27: number; gapPct: number; rank: number; of: number };
}

export function readOfficial(off: OfficialData, salary: number | null): OfficialReading {
  const d = off.ine.extra.ticDistribution;
  const quantiles = [d.p10, d.q1, d.median, d.q3, d.p90].map((v) => Math.round(v));
  const sorted = [...off.eurostat.countries].sort((a, b) => b[2] - a[2]);
  return {
    ine: {
      year: off.ine.year,
      source: off.ine.source,
      url: off.ine.url,
      licenseUrl: off.ine.licenseUrl,
      occupation: off.ine.occupation,
      quantiles,
      mean: Math.round(d.mean),
      allMedian: Math.round(off.ine.allOccupations.annualMedian),
      yours: salary && salary > 0 ? percentileOf(salary, quantiles) : null,
    },
    europe: {
      year: off.eurostat.year,
      source: off.eurostat.source,
      url: off.eurostat.url,
      licenseUrl: off.eurostat.licenseUrl,
      spain: off.eurostat.spain,
      eu27: off.eurostat.eu27,
      gapPct: Math.round(((off.eurostat.spain - off.eurostat.eu27) / off.eurostat.eu27) * 100),
      rank: sorted.findIndex((c) => c[0] === 'ES') + 1,
      of: sorted.length,
    },
  };
}
