import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  bandEdges,
  bucketForYears,
  groupedMedian,
  percentileOf,
  readMarket,
  roleLadder,
  roleOfferTrend,
  rolesBoard,
  roles,
  tension,
  tensionVerdict,
  TALENT_TO_OFFER_ROLE,
  type MarketData,
} from '../src/lib/market.ts';

const data = JSON.parse(fs.readFileSync(new URL('../src/data/market/manfred-tcr-2026.json', import.meta.url), 'utf8')) as MarketData;

test('el fichero de datos cita fuente y licencia', () => {
  assert.equal(data.meta.license, 'CC BY-NC 4.0');
  assert.match(data.meta.url, /getmanfred\.com\/tech-career-report/);
});

test('todos los roles del talento tienen datos en los cuatro tramos y un cruce declarado', () => {
  for (const r of roles(data)) {
    for (const b of ['<2', '2-5', '5-10', '>10'] as const) {
      assert.equal(data.talent.salary[b][r]?.length, 6, `${r} ${b} franjas`);
      // Percentiles: cinco cifras o null (Manfred no da dato con muestra pequeña).
      const q = data.talent.cobra[b][r];
      assert.ok(q === null || q.length === 5, `${r} ${b} percentiles`);
    }
    assert.ok(r in TALENT_TO_OFFER_ROLE, `${r} sin cruce con las ofertas`);
    const offer = TALENT_TO_OFFER_ROLE[r];
    if (offer) assert.ok(data.cross.roles.some((x) => x[0] === offer), `${offer} no está en las ofertas`);
  }
});

test('tramos de experiencia: sin solapes', () => {
  assert.equal(bucketForYears(0), '<2');
  assert.equal(bucketForYears(1.9), '<2');
  assert.equal(bucketForYears(2), '2-5');
  assert.equal(bucketForYears(4), '2-5');
  assert.equal(bucketForYears(5), '5-10');
  assert.equal(bucketForYears(9), '5-10');
  assert.equal(bucketForYears(10), '>10');
});

test('tensión: Kubernetes sale 2,0× como dice el informe', () => {
  const k = data.cross.tech.find((t) => t[0] === 'Kubernetes')!;
  const t = tension(k[2], k[1])!;
  assert.equal(Math.round(t * 10) / 10, 2.0);
  assert.equal(tensionVerdict(t), 'tension');
  assert.equal(tensionVerdict(1), 'equilibrio');
  assert.equal(tensionVerdict(0.36), 'saturado');
  assert.equal(tension(5, 0), null);
});

test('mediana agrupada: interpola dentro de la franja y no inventa techo', () => {
  const edges = bandEdges(data.talent.salaryBands);
  assert.deepEqual(edges, [20000, 30000, 40000, 50000, 60000, 80000]);
  // 50 % justo en el límite 30K
  assert.equal(groupedMedian([50, 50, 0, 0, 0, 0], edges).value, 30000);
  // todo en la franja abierta: se dice que es "más de 80K"
  assert.deepEqual(groupedMedian([0, 0, 0, 0, 0, 100], edges), { value: 80000, openTop: true });
  assert.equal(groupedMedian([], edges).value, null);
});

test('percentil: interpolación y extremos', () => {
  const q = [38000, 45000, 54000, 65000, 80000];
  assert.deepEqual(percentileOf(54000, q), { p: 50, outside: null });
  assert.deepEqual(percentileOf(30000, q), { p: 10, outside: 'below' });
  assert.deepEqual(percentileOf(90000, q), { p: 90, outside: 'above' });
  assert.equal(percentileOf(59500, q).p, 63); // a medio camino entre P50 y P75
});

test('lectura de un backend con 10+ años en Madrid', () => {
  const r = readMarket(data, {
    role: 'Backend Developer',
    exp: '>10',
    city: 'madrid',
    english: 1,
    modality: 'remote',
    stack: ['Java', 'Kubernetes', 'NodeJS'],
    salary: 50000,
  });
  assert.equal(r.role!.offerRole, 'Backend');
  assert.equal(r.role!.offerMedian, 37500); // "La mediana ofertada para backend es de 37.500 €"
  assert.equal(r.experience!.levelMedian, 55000);
  assert.deepEqual(r.salary!.earn, [38000, 45000, 54000, 65000, 80000]);
  // 50.000 entre P25 (45.000) y P50 (54.000): 25 + 25 × 5.000 / 9.000 ≈ 39
  assert.equal(r.salary!.yours!.percentile!.p, 39);
  assert.equal(r.city!.name, 'Madrid');
  assert.equal(r.english.medians[2], 33000);
  // Node.js llega como "NodeJS" desde el informe: se normaliza
  assert.ok(r.stack.some((t) => t.name === 'Node.js'));
  // no se sugiere aprender lo que ya tiene
  assert.ok(!r.suggestions.some((s) => s.id === 'tech-Kubernetes'));
  assert.ok(r.suggestions.some((s) => s.id === 'english'));
});

test('los roles sin pareja en las ofertas no reciben tensión inventada', () => {
  const r = readMarket(data, { role: 'Scrum Master & Agile Coach', exp: '5-10', city: null, english: null, modality: null, stack: [], salary: null });
  assert.equal(r.role!.tension, null);
  assert.equal(r.role!.verdict, null);
  assert.equal(r.salary!.yours, null);
});

test('frontend: rol saturado y se dice con su cifra', () => {
  const r = readMarket(data, { role: 'Frontend Developer', exp: '2-5', city: null, english: 3, modality: null, stack: ['React'], salary: null });
  assert.equal(r.role!.verdict, 'saturado');
  const s = r.suggestions.find((x) => x.id === 'role-saturated');
  assert.ok(s);
  assert.match(s!.detail, /14,7 %/);
});

test('la mediana que pide un backend con 10+ años cuadra con el texto del informe (57.700 €)', () => {
  const r = readMarket(data, { role: 'Backend Developer', exp: '>10', city: null, english: null, modality: null, stack: [], salary: null });
  assert.deepEqual(r.salary!.askMedian, { value: 57700, openTop: false });
});

import { secondOpinion, type SoData } from '../src/lib/market.ts';
const so = JSON.parse(fs.readFileSync(new URL('../src/data/market/stackoverflow-2025-es.json', import.meta.url), 'utf8')) as SoData;

test('Stack Overflow: cita licencia ODbL y solo celdas con n ≥ 10', () => {
  assert.match(so.meta.license, /ODbL/);
  for (const cells of [so.allDevs, ...Object.values(so.byRole)]) {
    for (const c of Object.values(cells)) if (c) assert.ok(c.n >= 10 && c.p25 <= c.p50 && c.p50 <= c.p75);
  }
});

test('segunda opinión: el rol si hay muestra; si no, todos; y se marca si es pequeña', () => {
  const own = secondOpinion(so, 'Backend Developer', '5-10')!;
  assert.equal(own.scope, 'rol');
  assert.equal(own.cell.n, 17);
  assert.equal(own.small, true);
  const fallback = secondOpinion(so, 'QA & Testing', '5-10')!;
  assert.equal(fallback.scope, 'todos');
  assert.equal(secondOpinion({ ...so, allDevs: { ...so.allDevs, '<2': null } }, 'QA & Testing', '<2'), null);
});

test('la lectura lleva la segunda opinión y el uso en España de cada tecnología', () => {
  const r = readMarket(data, { role: 'Full-Stack Developer', exp: '5-10', city: null, english: null, modality: null, stack: ['Python'], salary: null }, { so });
  assert.equal(r.secondOpinion?.cell.p50, 49000);
  assert.equal(r.stack[0].soPct, so.tech.Python);
  // sin la segunda fuente, la lectura sigue igual
  assert.equal(readMarket(data, { role: 'Full-Stack Developer', exp: '5-10', city: null, english: null, modality: null, stack: [], salary: null }).secondOpinion, null);
});

import { readOfficial, type OfficialData } from '../src/lib/market.ts';
const off = JSON.parse(fs.readFileSync(new URL('../src/data/market/oficiales-es.json', import.meta.url), 'utf8')) as OfficialData;

test('referencia oficial: INE 2022 (CC BY 4.0) y Eurostat, con sus cifras', () => {
  assert.match(off.ine.license, /CC BY 4\.0/);
  const r = readOfficial(off, null);
  assert.deepEqual(r.ine.quantiles, [25979, 32763, 41846, 54731, 67741]);
  assert.equal(r.ine.allMedian, 22383);
  assert.equal(r.europe.gapPct, -21); // 45.646 frente a 57.522
  assert.equal(r.europe.rank, 16);
  assert.equal(r.europe.of, 34);
  assert.equal(r.ine.yours, null);
  assert.equal(readOfficial(off, 41846).ine.yours!.p, 50);
});

// Sin rol ni experiencia la lectura no se vacía: enseña lo que no depende de ellos.
test('lectura sin experiencia: rol, stack y ciudad sí; casilla de salario no', () => {
  const r = readMarket(data, { role: 'Backend Developer', exp: null, city: 'Barcelona', english: null, modality: null, stack: ['Python', 'PHP'], salary: 40000 });
  assert.equal(r.role!.tension, tension(22, 22.96));
  assert.equal(r.experience, null);
  assert.equal(r.salary, null);
  assert.equal(r.secondOpinion, null);
  assert.equal(r.city!.offers, 18762);
  assert.deepEqual(r.stack.map((t) => t.name).sort(), ['PHP', 'Python']);
  const sinRol = readMarket(data, { role: null, exp: null, city: null, english: null, modality: null, stack: [], salary: null });
  assert.equal(sinRol.role, null);
  assert.ok(sinRol.suggestions.every((s) => s.id !== 'salary-low'));
});

test('panorama de roles: cruza con las ofertas, ordenado por tensión y sin roles sin pareja', () => {
  const rows = rolesBoard(data);
  assert.ok(rows.length >= 15);
  assert.ok(!rows.some((r) => r.role === 'Scrum Master & Agile Coach')); // sin pareja en las ofertas
  for (let i = 1; i < rows.length; i++) assert.ok((rows[i - 1].tension ?? -1) >= (rows[i].tension ?? -1));
  const backend = rows.find((r) => r.role === 'Backend Developer')!;
  assert.equal(backend.offersPct, 22);
  assert.equal(backend.offerMedian, 37500); // 2026 en la serie de TheirStack
});

test('escalera del rol: los cuatro tramos con lo que cobra, pide y se ofrece', () => {
  const steps = roleLadder(data, 'Backend Developer');
  assert.deepEqual(steps.map((s) => s.bucket), ['<2', '2-5', '5-10', '>10']);
  assert.deepEqual(steps[2].earn, [32000, 38000, 45000, 55000, 65000]);
  assert.equal(steps[2].levelName, 'Senior');
  assert.ok(steps.every((s) => s.askMedian.value == null || s.askMedian.value > 0));
  const trend = roleOfferTrend(data, 'Backend Developer')!;
  assert.equal(trend.offerRole, 'Backend');
  assert.deepEqual(trend.medians, [39000, 35000, 36500, 37500]);
  assert.equal(roleOfferTrend(data, 'Scrum Master & Agile Coach'), null);
});
