// Cabeceras de seguridad (custos F2, hallazgo 2: sin CSP, sin nosniff, sin Referrer-Policy).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import config from '../next.config.ts';

async function cabeceras(): Promise<Record<string, string>> {
  const reglas = await config.headers!();
  const todas = reglas.find((r) => r.source === '/:path*');
  assert.ok(todas, 'falta la regla para todas las rutas');
  return Object.fromEntries(todas.headers.map((h) => [h.key.toLowerCase(), h.value]));
}

test('HSTS con preload, como antes', async () => {
  assert.match((await cabeceras())['strict-transport-security'], /max-age=63072000; includeSubDomains; preload/);
});

test('nosniff y Referrer-Policy', async () => {
  const h = await cabeceras();
  assert.equal(h['x-content-type-options'], 'nosniff');
  assert.equal(h['referrer-policy'], 'strict-origin-when-cross-origin');
});

test('CSP: nada de fuera, sin plugins, sin marcos ajenos, sin cambiar la base', async () => {
  const csp = (await cabeceras())['content-security-policy'] ?? '';
  for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'", "form-action 'self'", "connect-src 'self'"]) {
    assert.ok(csp.includes(d), `falta «${d}» en la CSP: ${csp}`);
  }
  // Las capturas del informe llegan como data:image/jpeg y las descargas son blob:.
  assert.match(csp, /img-src 'self' data: blob:/);
  // En producción, nada de eval.
  assert.ok(!csp.includes('unsafe-eval'), 'unsafe-eval no puede ir en producción');
});
