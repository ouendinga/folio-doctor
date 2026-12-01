// Pasa por readPage + el clasificador las webs de prueba y dice si el filtro
// acierta. Hace peticiones reales (espaciadas 2 s):
//
//   node scripts/probar-filtro.ts            # sin npx
//   node scripts/probar-filtro.ts --detalle  # con las señales de cada una
//
// Se ejecuta con Node 22 (quita los tipos). Es un .ts porque importa los .ts
// de src/lib sin compilar.
import { readPage } from '../src/lib/pageReader.ts';
import { checkAddress, checkPortfolio } from '../src/lib/portfolioCheck.ts';

const PORTFOLIOS = [
  'https://alvarosolis.dev/',
  'https://midu.dev',
  'https://brittanychiang.com',
  'https://carlosazaustre.es',
  'https://www.joshwcomeau.com',
  'https://stiven-triana-dev.github.io',
  'https://abraham-src.github.io',
  'https://luciano-portafolio.vercel.app',
  'https://yeder.dev',
  'https://hectorfgonzalez.com',
];
const NOT_PORTFOLIOS = [
  'https://www.google.com',
  'https://www.amazon.es',
  'https://elpais.com',
  'https://stripe.com',
  'https://es.wikipedia.org/wiki/Barcelona',
  'https://www.getmanfred.com',
  'https://github.com/ouendinga',
  'https://www.linkedin.com/in/test',
];

const detail = process.argv.includes('--detalle');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function one(url: string) {
  const early = checkAddress(url);
  if (early) return { verdict: early, chars: 0 };
  const page = await readPage(url);
  return { verdict: checkPortfolio({ url, text: page.text, title: page.title, description: page.description, links: page.links }), chars: page.text.length, via: page.via };
}

let good = 0;
let bad = 0;
for (const [group, urls, expect] of [
  ['Portfolios (deben pasar)', PORTFOLIOS, true],
  ['No portfolios (deben rechazarse)', NOT_PORTFOLIOS, false],
] as const) {
  console.log(`\n${group}`);
  let ok = 0;
  for (const url of urls) {
    let line: string;
    try {
      const { verdict, chars, via } = await one(url);
      const right = verdict.portfolio === expect;
      if (right) ok++;
      line = `${right ? 'OK ' : 'MAL'} ${verdict.portfolio ? 'pasa    ' : 'rechaza '} ${url}  [${via ?? 'sin leer'}, ${chars} car.]  ${verdict.reason}`;
    } catch (e) {
      line = `MAL error    ${url}  ${e instanceof Error ? e.message : e}`;
    }
    console.log(line);
    if (!line.startsWith('OK')) bad++;
    await sleep(2000);
  }
  good += ok;
  console.log(`=> ${ok}/${urls.length}`);
}
if (detail) console.log('\n(--detalle: el motivo de cada veredicto va en la línea)');
console.log(`\nTotal: ${good}/${PORTFOLIOS.length + NOT_PORTFOLIOS.length}`);
process.exit(bad ? 1 : 0);
