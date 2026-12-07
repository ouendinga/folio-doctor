// ¿Esto es un portfolio? Filtro previo a cualquier análisis. Puro y explicable:
// por reglas, sin modelo. Rechaza SOLO cuando está claro que no lo es (tienda,
// medio de noticias, web de empresa o SaaS, buscador, wiki, página de una red
// social); ante la duda, deja pasar. Un falso rechazo cuesta más que un
// análisis de más.

export type Platform = 'linkedin' | 'github' | 'red-social';

export interface PortfolioVerdict {
  portfolio: boolean;
  reason: string;
  platform?: Platform;
}

export interface PortfolioInput {
  url: string;
  text: string;
  title?: string | null;
  description?: string | null;
  links: { url: string; text: string }[];
}

const SOCIAL: Record<string, string> = {
  'x.com': 'X',
  'twitter.com': 'X',
  'instagram.com': 'Instagram',
  'facebook.com': 'Facebook',
  'tiktok.com': 'TikTok',
  'youtube.com': 'YouTube',
  'youtu.be': 'YouTube',
  'behance.net': 'Behance',
  'dribbble.com': 'Dribbble',
};

const hostOf = (url: string): string | null => {
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
};
const isHost = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

// Páginas de una plataforma (no se leen: piden sesión o se leen aparte) y sitios
// archiconocidos que no son un portfolio. Solo mira la dirección, así se puede
// decidir antes de descargar nada.
export function checkAddress(url: string): PortfolioVerdict | null {
  const host = hostOf(url);
  if (!host) return null;
  if (isHost(host, 'linkedin.com')) {
    return { portfolio: false, platform: 'linkedin', reason: 'LinkedIn no se puede leer sin sesión: pon la web del portfolio.' };
  }
  if (host === 'github.com') {
    return {
      portfolio: false,
      platform: 'github',
      reason: 'El GitHub se lee aparte: pon la web del portfolio y el usuario de GitHub en su campo.',
    };
  }
  for (const [domain, name] of Object.entries(SOCIAL)) {
    if (isHost(host, domain)) {
      return {
        portfolio: false,
        platform: 'red-social',
        reason: `${name} no se puede leer sin sesión: pon la web del portfolio.`,
      };
    }
  }
  // Un CV o un portfolio en Drive o Docs es un documento, no una web (Google Sites sí lo es: se lee).
  if (host === 'docs.google.com' || host === 'drive.google.com') {
    return { portfolio: false, reason: 'Es un documento de Google, no una web: aquí se analiza la web del portfolio. Pon su dirección.' };
  }
  for (const k of KNOWN) {
    if (k.re.test(host)) return { portfolio: false, reason: `Parece ${k.what}, no el portfolio de una persona. Pon la web de su portfolio.` };
  }
  return null;
}

// Sitios que se conocen de sobra y no son el portfolio de nadie. Una lista
// corta, solo de lo evidente; el resto lo decide el contenido.
const KNOWN: { re: RegExp; what: string }[] = [
  // Solo el buscador en sí: sites.google.com aloja portfolios.
  { re: /^(www\.)?(google|bing|yahoo|duckduckgo|ecosia|baidu|yandex)\.[a-z.]+$/, what: 'un buscador' },
  { re: /(^|\.)wikipedia\.org$|(^|\.)wikimedia\.org$|(^|\.)fandom\.com$/, what: 'una enciclopedia o wiki' },
  { re: /(^|\.)(amazon|ebay|aliexpress|zalando|pccomponentes|elcorteingles|mediamarkt|fnac|wallapop)\.[a-z.]+$/, what: 'una tienda' },
  // Medido el 07-12-2026: boe.es pasaba por no tener señales en contra.
  { re: /(^|\.)(gob\.es|boe\.es|gov|gov\.[a-z]{2}|gouv\.fr|gc\.ca|europa\.eu|gencat\.cat|admin\.ch|bund\.de)$/, what: 'la web de una administración pública' },
  { re: /^(www\.)?example\.(com|org|net)$/, what: 'un dominio de ejemplo' },
];

const count = (text: string, re: RegExp) => (text.match(re) ?? []).length;
const pathOf = (url: string) => {
  try {
    return new URL(url).pathname;
  } catch {
    return '/';
  }
};

const DOCS =
  /\b(documentation|documentaci[oó]n|api reference|referencia de la api|getting started|primeros pasos|installation|instalaci[oó]n|edit this page|editar esta p[aá]gina|was this (?:page )?helpful|on this page|en esta p[aá]gina|table of contents|tutorials?|guides|gu[ií]as|reference|referencia|release notes|changelog)\b/gi;
const AGENCY =
  /\b(digital agency|creative agency|design agency|branding agency|agencia (?:digital|creativa|de dise[nñ]o|de marketing|de publicidad)|design studio|design consultancy|estudio de dise[nñ]o|our clients|nuestros clientes|we are an? (?:agency|studio|team|consultancy)|somos una (?:agencia|empresa|consultora|estudio)|we partner with)\b/gi;
const PARKED =
  /(this domain (?:is|may be) for sale|buy this domain|domain (?:is )?parked|this domain has been registered|el dominio (?:est[aá] )?en venta|este dominio est[aá] en venta|compra este dominio|dominio aparcado|parkingcrew|sedoparking|hugedomains|afternic)/i;

// Cada señal pesa lo suyo: «se presenta en primera persona» pesa más que «tiene
// un correo». Se rechaza solo si lo de en contra es claro y supera con holgura
// a lo de a favor (checkPortfolio).
interface Signal {
  why: string;
  weight: number;
}
interface Signals {
  pro: Signal[];
  con: Signal[];
}

const ROLE =
  /\b(developer|desarrollador(?:a)?|engineer|ingenier[oa]|designer|dise[nñ]ador(?:a)?|programmer|programador(?:a)?|data scientist|devops|full[- ]?stack|front[- ]?end|back[- ]?end|freelance|ux\b|ui\b|analista|arquitect[oa] de software|software)\b/gi;
const FIRST_PERSON =
  /(?:^|[\s.!¡(])(?:hola,?\s+(?:soy|me llamo)|hi,?\s+(?:i['’]?m|i am|my name)|hello,?\s+(?:i['’]?m|i am)|i['’]?m an?\s|i am an?\s|soy\s+(?:un|una|el|la|desarrollador|ingenier|dise[nñ]ador|programador|estudiante|freelance|[a-záéíóúñ]+\s+(?:de|y)\s)|me llamo\s|mi nombre es\s|my name is\s|mis proyectos|my projects|my work|mi trabajo|sobre m[ií]|about me)/gi;
const SECTIONS: Record<string, RegExp> = {
  proyectos: /\b(proyectos?|projects?|trabajos|works?|case studies)\b/i,
  experiencia: /\b(experiencia|experience|trayectoria|career)\b/i,
  sobre: /\b(sobre m[ií]|about(?: me)?|qui[eé]n soy|who i am|acerca de m[ií])\b/i,
  contacto: /\b(contacto|contact(?:ar)?|hablemos|get in touch|let['’]s talk|escr[ií]beme)\b/i,
  cv: /\b(cv|curr[ií]culum|resume|r[eé]sum[eé])\b/i,
  portfolio: /\b(portfolio|portafolio)\b/i,
  habilidades: /\b(skills|habilidades|tecnolog[ií]as|stack|technologies)\b/i,
};

// La navegación de una empresa o un SaaS tiene páginas que un portfolio no
// tiene: precios, acceso de clientes, ventas, casos de éxito, prensa…
const COMPANY_PATHS =
  /\/(pricing|precios|tarifas|login|signin|sign-in|iniciar-sesion|register|signup|sign-up|enterprise|empresas|customers|casos-de-exito|case-studies|solutions|soluciones|demo|sales|ventas|nosotros|about-us|careers|products|productos|partners|newsroom|press|startups|planes|plans|checkout|cart|carrito)\b/i;

function personLinks(links: { url: string; text: string }[]) {
  let github = false;
  let linkedin = false;
  let mail = false;
  for (const l of links) {
    if (/^mailto:/i.test(l.url)) mail = true;
    if (/^https?:\/\/(www\.)?github\.com\/[A-Za-z0-9-]+\/?$/i.test(l.url)) github = true;
    if (/^https?:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\//i.test(l.url)) linkedin = true;
  }
  return { github, linkedin, mail };
}

function companyNavigation(links: { url: string }[]): number {
  const found = new Set<string>();
  for (const l of links) {
    let path: string;
    try {
      path = new URL(l.url).pathname;
    } catch {
      continue;
    }
    const m = COMPANY_PATHS.exec(path);
    if (m) found.add(m[1].toLowerCase());
  }
  return found.size;
}

export function gather(p: PortfolioInput): Signals {
  const text = p.text;
  const head = `${p.title ?? ''}\n${p.description ?? ''}\n${text.slice(0, 1500)}`;
  const all = `${p.title ?? ''}\n${p.description ?? ''}\n${text}`;
  const pro: Signal[] = [];
  const con: Signal[] = [];
  const add = (list: Signal[], weight: number, why: string) => list.push({ why, weight });

  // A favor
  if (count(head, FIRST_PERSON) > 0) add(pro, 3, 'se presenta en primera persona');
  const roles = count(head, ROLE);
  if (roles > 0) add(pro, 1, 'nombra un oficio');
  if (roles >= 3) add(pro, 1, 'el oficio sale varias veces al principio');
  const sections = Object.values(SECTIONS).filter((re) => re.test(all)).length;
  if (sections >= 3) add(pro, sections >= 5 ? 2 : 1, `${sections} secciones típicas de portfolio`);
  const l = personLinks(p.links);
  if (l.github) add(pro, 1, 'enlaza a un usuario de GitHub');
  if (l.linkedin) add(pro, 2, 'enlaza a un perfil de LinkedIn');
  if (l.mail) add(pro, 1, 'tiene un correo de contacto');
  if (/(^|\.)github\.io$/i.test(hostOf(p.url) ?? '')) add(pro, 3, 'está en github.io');

  // En contra
  const shop = count(all, /\b(a[ñn]adir al carrito|add to cart|carrito|checkout|finalizar compra|cesta|env[ií]o gratis|free shipping|comprar ahora|buy now)\b/gi);
  if (shop >= 2) add(con, 3, 'carrito o compra');
  const prices = count(all, /(?:\d[\d.,]*\s?(?:€|eur\b|\$|usd\b))|(?:(?:€|\$)\s?\d[\d.,]*)/gi);
  if (prices >= 6) add(con, 2, `${prices} precios`);
  if (/\b(pricing|tarifas|precios y planes|planes y precios|our plans|nuestros planes|sign up|free trial|prueba gratis|prueba gratuita|start for free|empieza gratis|book a demo|solicita una demo|request a demo|contacta con ventas|contact sales|talk to sales)\b/i.test(all)) {
    add(con, 2, 'precios, planes, ventas o prueba gratuita');
  }
  if (/\b(nuestros servicios|our services|nuestro equipo|our team|sobre nosotros|about us|qui[eé]nes somos|who we are|nuestros clientes|our customers|nuestra misi[oó]n|our mission|trabaja con nosotros|we['’]re hiring|join our team)\b/i.test(all)) {
    add(con, 3, 'habla en nombre de una empresa («nuestros servicios», «nuestro equipo»)');
  }
  const we = count(all, /\b(we|our|we['’]re|nosotros|nuestr[oa]s?|somos|tenemos|queremos|ayudamos|ofrecemos)\b/gi);
  const words = Math.max(1, all.split(/\s+/).length);
  if (we >= 8 && we / words > 0.005) add(con, 2, `«nosotros» ${we} veces`);
  const dates = count(all, /\b\d{1,2}\s+(?:de\s+)?(?:ene|feb|mar|abr|may|jun|jul|ago|sep|sept|oct|nov|dic|jan|apr|aug|dec)[a-z]*\.?(?:\s+(?:de\s+)?\d{4})?|\b(?:hace\s+\d+\s+(?:horas?|d[ií]as?|minutos?)|\d{4}-\d{2}-\d{2})\b/gi);
  if (dates >= 8) add(con, 2, `${dates} fechas de artículos o noticias`);
  const datedLinks = new Set(p.links.map((x) => x.url).filter((u) => /\/(19|20)\d{2}[-/]\d{2}[-/]\d{2}\//.test(u))).size;
  if (datedLinks >= 10) add(con, 3, `${datedLinks} enlaces a artículos con fecha`);
  if (/\b(última hora|ultima hora|últimas noticias|ultimas noticias|breaking news|latest news|top stories)\b/i.test(all)) add(con, 3, 'portada de un medio de noticias');
  if (/(\[editar\]|\bedit(?:ar)? source\b|esta p[aá]gina se edit[oó]|texto disponible bajo la licencia)/i.test(all)) add(con, 4, 'es una wiki');
  // Documentación técnica (07-12-2026: nextjs.org/docs y MDN pasaban). Medido: los portfolios dan 0-6
  // de estas palabras, aunque escriban tutoriales; la documentación, 11-18.
  const docs = count(all, DOCS);
  if (docs >= 10) add(con, 3, `documentación técnica (${docs} rótulos de guías y referencia)`);
  if (/^(docs|developers?|devdocs|api)\./i.test(hostOf(p.url) ?? '') || /^\/(docs|documentation|learn|reference|api)(\/|$)/i.test(pathOf(p.url))) {
    add(con, 2, 'la dirección es de documentación');
  }
  const agency = count(all, AGENCY);
  if (agency >= 2) add(con, agency >= 4 ? 4 : 3, 'una agencia o un estudio que habla de sus clientes');
  if (PARKED.test(all)) add(con, 6, 'un dominio aparcado o en venta');
  if (text.length < 400 && /\b(en construcci[oó]n|pr[oó]ximamente|under construction|coming soon|work in progress)\b/i.test(all)) {
    add(con, 4, 'una web en construcción, todavía sin contenido');
  }
  const nav = companyNavigation(p.links);
  if (nav >= 4) add(con, 3, `la navegación es la de una empresa (${nav} páginas de precios, clientes, ventas…)`);
  if (/\b(suscr[ií]bete|subscribe to our newsletter|pol[ií]tica de cookies|cookie settings|aceptar todas las cookies)\b/i.test(all) && we >= 3) {
    add(con, 1, 'suscripción y cookies, como un medio o una empresa');
  }
  return { pro, con };
}

export function checkPortfolio(p: PortfolioInput): PortfolioVerdict {
  const byAddress = checkAddress(p.url);
  if (byAddress) return byAddress;

  const { pro, con } = gather(p);
  const sum = (xs: Signal[]) => xs.reduce((n, x) => n + x.weight, 0);
  const proScore = sum(pro);
  const conScore = sum(con);
  // Rechazo solo si lo de en contra es claro (4 o más) y supera a lo de a favor
  // por 2 o más. Una señal suelta (un «sign up» en un blog personal) no basta.
  if (conScore >= 4 && conScore >= proScore + 2) {
    const why = [...con].sort((a, b) => b.weight - a.weight).slice(0, 3).map((x) => x.why);
    return { portfolio: false, reason: `No parece el portfolio de una persona: ${why.join('; ')}. Pon la web de su portfolio.` };
  }
  return {
    portfolio: true,
    reason: pro.length ? `Parece un portfolio: ${pro.slice(0, 3).map((x) => x.why).join('; ')}.` : 'No hay señales claras en contra; se analiza.',
  };
}

// Una página que no se pudo leer no se analiza: hasta el 07-12-2026 pasaba «ante
// la duda» y se gastaba navegador, PageSpeed e IA en una página de error. Si se
// leyó algo de texto, decide el contenido (checkPortfolio), no esto.
export function unreadableVerdict(p: { ok: boolean; text: string; reason?: string; status?: number }): PortfolioVerdict | null {
  if (p.ok || p.text.trim()) return null;
  const reason = p.reason ?? '';
  const status = p.status ?? Number(/respondi[oó] (\d{3})/.exec(reason)?.[1] ?? 0);
  if (status === 404 || status === 410) {
    return { portfolio: false, reason: `La web responde ${status}: esa página no existe. Revisa la dirección.` };
  }
  if (status === 401 || status === 403 || status === 429) {
    return { portfolio: false, reason: `La web no deja que la lea un programa (responde ${status}). Si es tuya, revisa la protección contra robots.` };
  }
  if (status >= 400) return { portfolio: false, reason: `La web responde ${status}: ahora mismo no funciona. Prueba otra vez más tarde.` };
  if (/pdf/i.test(reason)) return { portfolio: false, reason: 'Es un PDF, no una web: aquí se analiza la web del portfolio. Pon su dirección.' };
  if (/no es una p[aá]gina/i.test(reason)) return { portfolio: false, reason: 'Esa dirección no es una página web. Pon la de la web del portfolio.' };
  if (/ENOTFOUND|EAI_AGAIN|NAME_NOT_RESOLVED/i.test(reason)) return { portfolio: false, reason: 'No se encuentra esa dirección: revisa que esté bien escrita.' };
  return { portfolio: false, reason: 'No se ha podido abrir la web (no contesta o tarda demasiado). Prueba otra vez en un momento.' };
}
