import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeWebScore } from '../src/lib/score.ts';

const lh = { performance: 90, accessibility: 100, bestPractices: 90, seo: 100, measured: true };

test('sin PageSpeed no hay nota: null, no un número inventado', () => {
  assert.equal(computeWebScore({ lighthouse: { ...lh, measured: false }, scraperRan: true, brokenLinks: 0, smallButtons: 0, consoleErrors: 0 }), null);
});

test('sin navegador: la media de Lighthouse sin restar lo que no se miró', () => {
  assert.equal(computeWebScore({ lighthouse: lh, scraperRan: false, brokenLinks: 9, smallButtons: 9, consoleErrors: 9 }), 95);
});

test('con navegador: restas con tope', () => {
  assert.equal(computeWebScore({ lighthouse: lh, scraperRan: true, brokenLinks: 1, smallButtons: 0, consoleErrors: 0 }), 90);
  assert.equal(computeWebScore({ lighthouse: lh, scraperRan: true, brokenLinks: 99, smallButtons: 99, consoleErrors: 99 }), 25);
});

import { parseSalary } from '../src/lib/format.ts';

test('salario escrito a mano', () => {
  assert.equal(parseSalary('45k'), 45000);
  assert.equal(parseSalary('45,5k'), 45500);
  assert.equal(parseSalary('45.000 €'), 45000);
  assert.equal(parseSalary('45000'), 45000);
  assert.equal(parseSalary('1.200.000'), null); // fuera de rango
  assert.equal(parseSalary('mucho'), null);
  assert.equal(parseSalary(''), null);
});
