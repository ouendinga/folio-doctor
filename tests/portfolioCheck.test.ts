import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkAddress, checkPortfolio, unreadableVerdict, type PortfolioInput } from '../src/lib/portfolioCheck.ts';

const mail = { url: 'mailto:hola@example.dev', text: 'Escríbeme' };
const gh = { url: 'https://github.com/anaperez', text: 'GitHub' };
const li = { url: 'https://www.linkedin.com/in/anaperez', text: 'LinkedIn' };

const PORTFOLIOS: Record<string, PortfolioInput> = {
  'desarrolladora backend en español': {
    url: 'https://anaperez.dev/',
    title: 'Ana Pérez · Backend developer',
    description: 'Portfolio de Ana Pérez, desarrolladora backend.',
    text: 'Ana Pérez\nHola, soy Ana, desarrolladora backend con 6 años de experiencia en Java y Kubernetes.\nProyectos\nPlataforma de pagos: API con Spring Boot.\nExperiencia\n2021-hoy Backend developer en una fintech.\nSobre mí\nMe gusta el código limpio.\nContacto\nEscríbeme.',
    links: [gh, li, mail],
  },
  'frontend en inglés': {
    url: 'https://brit.example.com/',
    title: 'Brit Chen',
    description: 'Software engineer who loves building accessible interfaces.',
    text: "Brit Chen\nHi, I'm Brit, a software engineer who builds accessible, pixel-perfect user interfaces.\nAbout\nI'm a front-end engineer based in Boston.\nExperience\nSenior engineer at a design platform.\nProjects\nA design system used by 40 teams.\nResume",
    links: [gh, li],
  },
  'diseñadora UX sin GitHub': {
    url: 'https://marta-ux.example/',
    title: 'Marta Ruiz — UX/UI designer',
    description: null,
    text: 'Marta Ruiz\nSoy diseñadora UX/UI. Diseño productos digitales centrados en las personas.\nProyectos\nApp de movilidad urbana\nRediseño de un banco\nSobre mí\nContacto\nmarta@example.com',
    links: [mail, li],
  },
  'alojada en github.io y casi sin texto': {
    url: 'https://luis-dev.github.io/',
    title: 'Luis',
    description: null,
    text: 'Luis García\nFull stack developer\nProyectos\nContacto',
    links: [gh],
  },
  'blog personal con fechas y suscripción': {
    url: 'https://josh.example.dev/',
    title: 'Josh · blog and courses',
    description: 'I am a developer who writes about CSS and React.',
    text:
      "Hi, I'm Josh, a software developer and educator. Welcome to my blog.\n" +
      Array.from({ length: 12 }, (_, i) => `Post number ${i}: 12 de mar de 2025`).join('\n') +
      '\nSubscribe to our newsletter\nProjects\nAbout me\nContact',
    links: [gh, mail],
  },
};

PORTFOLIOS['frontend que escribe tutoriales y guías'] = {
  url: 'https://sam.example.dev/',
  title: 'Sam Lee · Frontend developer',
  description: 'Tutorials and guides about CSS.',
  text: "Hi, I'm Sam, a frontend developer. I write tutorials and guides about CSS.\nProjects\nA CSS reference card\nGetting started with grid (tutorial)\nAbout me\nContact",
  links: [gh, li],
};

const NOT_PORTFOLIOS: Record<string, PortfolioInput> = {
  'tienda': {
    url: 'https://tienda-deportes.example/',
    title: 'Deportes Rápidos · Zapatillas y ropa',
    description: 'Envío gratis a partir de 50 €',
    text:
      'Añadir al carrito\nZapatillas running 89,90 €\nCamiseta técnica 24,95 €\nMochila 39,00 €\nChaqueta 119,00 €\nGorra 14,50 €\nCalcetines 9,95 €\nEnvío gratis en pedidos de más de 50 €\nFinalizar compra\nCarrito (0)',
    links: [{ url: 'https://tienda-deportes.example/carrito', text: 'Carrito' }, { url: 'https://tienda-deportes.example/checkout', text: 'Pagar' }],
  },
  'medio de noticias': {
    url: 'https://diario.example/',
    title: 'Diario Ejemplo · Últimas noticias',
    description: 'Noticias de última hora',
    text:
      'Últimas noticias\n' +
      Array.from({ length: 12 }, (_, i) => `Titular número ${i} del día\nhace ${i + 1} horas`).join('\n') +
      '\nSuscríbete\nPolítica de cookies',
    links: Array.from({ length: 15 }, (_, i) => ({ url: `https://diario.example/sociedad/2026-11-${10 + i}/titular-${i}.html`, text: `Titular ${i}` })),
  },
  'web corporativa': {
    url: 'https://consultora.example/',
    title: 'Consultora Ejemplo · Transformación digital',
    description: 'Nuestro equipo ayuda a las empresas a crecer.',
    text: 'Nuestros servicios\nSomos una consultora tecnológica. Nuestro equipo de 80 personas ofrece soluciones a medida.\nNuestros clientes\nQuiénes somos\nNuestra misión es acompañar a tu empresa.\nTrabaja con nosotros\nContacto',
    links: [{ url: 'https://consultora.example/clientes', text: 'Clientes' }],
  },
  'SaaS con precios': {
    url: 'https://app-saas.example/',
    title: 'Plantillas para equipos | Pricing',
    description: 'Start for free. Free trial for 14 days.',
    text: 'The platform for modern teams\nStart for free\nPricing\nStarter 9 $ / mes\nPro 29 $ / mes\nBusiness 99 $ / mes\nEnterprise: contact sales\nBook a demo\nOur customers love us. Our team is hiring.\nSign up',
    links: [
      { url: 'https://app-saas.example/pricing', text: 'Pricing' },
      { url: 'https://app-saas.example/login', text: 'Log in' },
      { url: 'https://app-saas.example/signup', text: 'Sign up' },
      { url: 'https://app-saas.example/enterprise', text: 'Enterprise' },
      { url: 'https://app-saas.example/customers', text: 'Customers' },
    ],
  },
  'wiki fuera de la lista': {
    url: 'https://wiki.example.org/wiki/Mont_Blanc',
    title: 'Mont Blanc - Wiki',
    description: null,
    text: 'Mont Blanc\nEl Mont Blanc es la montaña más alta de los Alpes. [editar]\nGeografía [editar]\nHistoria [editar]\nEsta página se editó por última vez el 3 de mayo de 2026.\nTexto disponible bajo la licencia Creative Commons.',
    links: [],
  },
  // Medidos el 07-12-2026 con webs reales: nextjs.org/docs y MDN pasaban como portfolio.
  'documentación técnica': {
    url: 'https://framework.example/docs',
    title: 'Docs | Framework',
    description: 'Documentation for developers.',
    text: 'Documentation\nGetting Started\nInstallation\nProject structure\nAPI Reference\nGuides\nTutorials\nOn this page\nWelcome to the documentation for developers. Frontend and backend engineers use it.\nWas this helpful?\nEdit this page on GitHub\nReference\nRelease notes\nPrevious\nNext',
    links: [{ url: 'https://github.com/framework', text: 'GitHub' }],
  },
  'agencia de diseño': {
    url: 'https://estudio.example/',
    title: 'Estudio Norte',
    description: 'An independent design studio.',
    text: 'We are a design studio. We partner with brands and institutions.\nOur work\nProjects\nOur clients include museums and universities.\nWe partner with cultural organisations.\nAbout\nContact',
    links: [],
  },
  'dominio aparcado': {
    url: 'https://nombre-libre.example/',
    title: 'nombre-libre.example',
    description: null,
    text: 'This domain is for sale!\nBuy this domain\nnombre-libre.example\nContact the owner',
    links: [],
  },
  'web en construcción': {
    url: 'https://pronto.example/',
    title: 'Próximamente',
    description: null,
    text: 'Web en construcción\nPróximamente',
    links: [],
  },
  'tienda de tecnología': {
    url: 'https://tecnoshop.example/',
    title: 'TecnoShop',
    description: 'Comprar ahora, envío gratis',
    text: 'Comprar ahora\nPortátil 15" 799 €\nMonitor 4K 329 €\nTeclado 59 €\nRatón 25 €\nAuriculares 79 €\nDisco SSD 69 €\nAñadir al carrito\nEnvío gratis',
    links: [],
  },
};

for (const [name, input] of Object.entries(PORTFOLIOS)) {
  test(`portfolio: ${name}`, () => {
    const v = checkPortfolio(input);
    assert.equal(v.portfolio, true, v.reason);
    assert.equal(v.platform, undefined);
  });
}

for (const [name, input] of Object.entries(NOT_PORTFOLIOS)) {
  test(`no portfolio: ${name}`, () => {
    const v = checkPortfolio(input);
    assert.equal(v.portfolio, false, v.reason);
    assert.ok(v.reason.length > 20, 'explica el motivo');
  });
}

test('ante la duda deja pasar: una página mínima o ilegible no se rechaza', () => {
  const v = checkPortfolio({ url: 'https://buscador-raro.example/', title: 'Buscador', description: 'Busca en toda la web', text: 'Buscador\nBusca en toda la web', links: [] });
  assert.equal(v.portfolio, true);
  assert.equal(checkPortfolio({ url: 'https://x.example/', text: '', links: [] }).portfolio, true);
});

test('una señal en contra suelta no basta', () => {
  const v = checkPortfolio({ url: 'https://dev.example/', title: 'Dev', text: 'Soy desarrollador. Free trial de mi curso. Proyectos. Contacto. Sobre mí.', links: [gh] });
  assert.equal(v.portfolio, true);
});

test('plataformas: LinkedIn, GitHub y redes no se leen, con su mensaje', () => {
  const li = checkAddress('https://www.linkedin.com/in/test');
  assert.deepEqual(li, { portfolio: false, platform: 'linkedin', reason: 'LinkedIn no se puede leer sin sesión: pon la web del portfolio.' });
  assert.equal(checkAddress('https://es.linkedin.com/in/test')?.platform, 'linkedin');
  const g = checkAddress('https://github.com/ouendinga');
  assert.equal(g?.platform, 'github');
  assert.equal(g?.reason, 'El GitHub se lee aparte: pon la web del portfolio y el usuario de GitHub en su campo.');
  for (const [u, name] of [
    ['https://x.com/alguien', 'X'],
    ['https://twitter.com/alguien', 'X'],
    ['https://www.instagram.com/alguien', 'Instagram'],
    ['https://www.facebook.com/alguien', 'Facebook'],
    ['https://www.tiktok.com/@alguien', 'TikTok'],
    ['https://www.youtube.com/@alguien', 'YouTube'],
    ['https://www.behance.net/alguien', 'Behance'],
    ['https://dribbble.com/alguien', 'Dribbble'],
  ]) {
    const v = checkAddress(u);
    assert.equal(v?.portfolio, false, u);
    assert.equal(v?.platform, 'red-social', u);
    assert.ok(v?.reason.startsWith(name), `${u}: ${v?.reason}`);
  }
});

test('*.github.io SÍ es un portfolio, y un dominio parecido a una red no se confunde con ella', () => {
  assert.equal(checkAddress('https://abraham-src.github.io'), null);
  assert.equal(checkAddress('https://github.io'), null);
  assert.equal(checkAddress('https://notlinkedin.com/in/test'), null);
  assert.equal(checkAddress('https://mix.com/'), null);
  assert.equal(checkAddress('https://www.amazon.es')?.portfolio, false);
  assert.equal(checkAddress('https://www.google.com')?.portfolio, false);
  assert.equal(checkAddress('https://es.wikipedia.org/wiki/Barcelona')?.portfolio, false);
});

test('documentos de Google: no son un buscador, y Google Sites sí puede ser un portfolio', () => {
  // El 07-12-2026 un CV en Drive o Docs salía «Parece un buscador» y un portfolio en Google Sites se rechazaba.
  for (const u of ['https://docs.google.com/document/d/abc/edit', 'https://drive.google.com/file/d/abc/view']) {
    const v = checkAddress(u);
    assert.equal(v?.portfolio, false, u);
    assert.match(v!.reason, /documento/i, u);
    assert.doesNotMatch(v!.reason, /buscador/, u);
  }
  assert.equal(checkAddress('https://sites.google.com/view/anaperez'), null);
  assert.match(checkAddress('https://www.google.com/')!.reason, /buscador/);
  assert.match(checkAddress('https://google.es')!.reason, /buscador/);
});

test('administraciones y dominios de ejemplo se rechazan por la dirección', () => {
  // El 07-12-2026 boe.es y example.com pasaban («no hay señales en contra»).
  for (const u of ['https://www.boe.es/', 'https://sede.agenciatributaria.gob.es/', 'https://www.usa.gov/', 'https://www.gov.uk/', 'https://commission.europa.eu/']) {
    assert.equal(checkAddress(u)?.portfolio, false, u);
    assert.match(checkAddress(u)!.reason, /administraci/, u);
  }
  for (const u of ['https://example.com/', 'https://www.example.org/', 'https://example.net']) {
    assert.match(checkAddress(u)?.reason ?? '', /ejemplo/, u);
  }
  assert.equal(checkAddress('https://govtech-ana.dev/'), null);
});

test('una web que no se pudo leer no se analiza, y se dice por qué', () => {
  // Hasta el 07-12-2026 pasaban «ante la duda» y se lanzaba navegador, PageSpeed e IA sobre una página de error.
  const v404 = unreadableVerdict({ ok: false, text: '', status: 404, reason: 'La web respondió 404' });
  assert.equal(v404?.portfolio, false);
  assert.match(v404!.reason, /404/);
  assert.match(v404!.reason, /direcci[oó]n/);
  assert.match(unreadableVerdict({ ok: false, text: '', status: 403, reason: 'La web respondió 403' })!.reason, /no deja/);
  assert.match(unreadableVerdict({ ok: false, text: '', status: 503, reason: 'La web respondió 503' })!.reason, /503/);
  assert.match(unreadableVerdict({ ok: false, text: '', reason: 'No es una página (application/pdf)' })!.reason, /PDF/);
  assert.match(unreadableVerdict({ ok: false, text: '', reason: 'getaddrinfo ENOTFOUND ana.example' })!.reason, /No se encuentra/);
  assert.match(unreadableVerdict({ ok: false, text: '', reason: 'net::ERR_CONNECTION_RESET' })!.reason, /otra vez/);
  assert.match(unreadableVerdict({ ok: false, text: '', reason: '' })!.reason, /otra vez/);
  // Si algo se leyó, decide el contenido.
  assert.equal(unreadableVerdict({ ok: true, text: 'Hola, soy Ana', reason: undefined }), null);
  assert.equal(unreadableVerdict({ ok: false, text: 'algo de texto', reason: 'parcial' }), null);
});
