// Extrae los datos del Tech Career Report de Manfred (CC BY-NC 4.0) a JSON.
//
// Manfred publica las cifras del informe dentro del JavaScript de la página
// interactiva, como objetos literales (D, M, X). Este script los lee SIN
// ejecutar nada: parsea el fichero con acorn y solo acepta nodos que sean
// datos (objetos, listas, números, textos). Cualquier otra cosa se descarta.
//
// Uso (una vez por edición del informe, a mano):
//   node scripts/extraer-manfred.mjs <ruta-al-bundle.js> > src/data/market/manfred-tcr-2026.json
//   node scripts/extraer-manfred.mjs <ruta-al-bundle.js> --todo   (todo lo que hay, para explorar)
//
// El bundle se descarga a mano UNA vez (no se le pide nada a Manfred en cada
// análisis): https://www.getmanfred.com/tech-career-report → <script src=…tcr26….js>
import fs from 'node:fs';
import * as acorn from 'acorn';

const file = process.argv[2];
if (!file) {
  console.error('Falta la ruta al bundle de Manfred');
  process.exit(1);
}

const src = fs.readFileSync(file, 'utf8');
const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' });

// Solo datos: si aparece una llamada, una variable o una función, no es un dato.
function literal(node) {
  switch (node.type) {
    case 'ObjectExpression': {
      const out = {};
      for (const p of node.properties) {
        if (p.type !== 'Property' || p.computed || p.kind !== 'init') throw new Error('propiedad no literal');
        const key = p.key.type === 'Identifier' ? p.key.name : String(p.key.value);
        // Una propiedad calculada (p. ej. una llamada) se salta y se avisa;
        // no tira el objeto entero.
        try {
          out[key] = literal(p.value);
        } catch (e) {
          console.error(`  · propiedad «${key}» descartada: ${e.message}`);
        }
      }
      return out;
    }
    case 'ArrayExpression':
      return node.elements.map((e) => (e === null ? null : literal(e)));
    case 'Literal':
      if (node.regex) throw new Error('regex');
      return node.value;
    case 'UnaryExpression':
      if (node.operator === '-' && node.argument.type === 'Literal') return -node.argument.value;
      if (node.operator === '!' && node.argument.type === 'Literal') return !node.argument.value;
      throw new Error('unario no literal');
    case 'TemplateLiteral':
      if (node.expressions.length) throw new Error('plantilla con expresiones');
      return node.quasis.map((q) => q.value.cooked).join('');
    default:
      throw new Error(`nodo no literal: ${node.type}`);
  }
}

const wanted = new Set(['D', 'M', 'X']);
const found = {};
(function walk(node) {
  if (!node || typeof node.type !== 'string') return;
  if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' && wanted.has(node.id.name) && node.init?.type === 'ObjectExpression' && !found[node.id.name]) {
    try {
      found[node.id.name] = literal(node.init);
    } catch (e) {
      console.error(`[${node.id.name}] descartado: ${e.message}`);
    }
  }
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v.type === 'string') walk(v);
  }
})(ast);

if (process.argv.includes('--todo')) {
  process.stdout.write(JSON.stringify(found, null, 1));
  process.exit(0);
}

// Solo lo que usa FolioDoctor. Si falta algo, mejor romper aquí que pintar
// un hueco en el informe.
const { D, M, X } = found;
const pick = (obj, name, keys) =>
  Object.fromEntries(
    keys.map((k) => {
      if (obj?.[k] === undefined) throw new Error(`Falta ${name}.${k} en el bundle: ¿ha cambiado el informe?`);
      return [k, obj[k]];
    }),
  );

const out = {
  meta: {
    source: 'Manfred · Tech Career Report 2026',
    url: 'https://www.getmanfred.com/tech-career-report',
    license: 'CC BY-NC 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-nc/4.0/deed.es',
    edition: 'noviembre de 2026',
    talentBase: 'Comunidad Manfred (127.665 profesionales); salarios del talento = lo que pide para cambiar',
    offersBase: 'Ofertas tech de los últimos 12 meses recogidas por TheirStack; salarios sobre las 102.792 de desarrollo',
    extractedAt: new Date().toISOString().slice(0, 10),
    changes: 'Extraído del informe interactivo sin modificar las cifras; FolioDoctor solo selecciona y cruza.',
  },
  talent: pick(D, 'D', ['salaryBands', 'salary', 'cobra', 'roles', 'english', 'expShare', 'techByArea']),
  offers: pick(M, 'M', ['totals', 'level', 'cities', 'ccaa', 'modality', 'skills', 'size', 'salaryYears']),
  cross: pick(X, 'X', ['roles', 'tech', 'tiers', 'tiersTotal', 'tiersTail', 'eng', 'remote', 'jr', 'offerYears']),
};

process.stdout.write(JSON.stringify(out, null, 1) + '\n');
