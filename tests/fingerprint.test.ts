import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fingerprintOf, type FingerprintInput } from '../src/lib/fingerprint.ts';
import { htmlToPage } from '../src/lib/pageReader.ts';

const base: FingerprintInput = {
  text: 'Hola, soy Ana\nDesarrolladora',
  links: [{ url: 'https://github.com/ana', text: 'GitHub' }],
  assets: ['https://ana.dev/_next/static/abc123/app.js', 'https://ana.dev/style.css'],
  etag: '"v1"',
};

test('la misma página da la misma huella, aunque cambie el espaciado, el orden o las mayúsculas', () => {
  const a = fingerprintOf(base);
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.equal(fingerprintOf({ ...base, text: '  hola,   SOY Ana \n\n Desarrolladora ' }), a);
  assert.equal(fingerprintOf({ ...base, assets: [...base.assets!].reverse() }), a);
  assert.equal(fingerprintOf({ ...base, links: [...base.links, ...base.links] }), a);
});

test('cambia si cambia el texto, un enlace, un fichero de un build o el ETag', () => {
  const a = fingerprintOf(base);
  assert.notEqual(fingerprintOf({ ...base, text: base.text + ' y mentora' }), a);
  assert.notEqual(fingerprintOf({ ...base, links: [{ url: 'https://github.com/otra', text: '' }] }), a);
  assert.notEqual(fingerprintOf({ ...base, assets: ['https://ana.dev/_next/static/def456/app.js'] }), a);
  assert.notEqual(fingerprintOf({ ...base, etag: '"v2"' }), a);
  assert.notEqual(fingerprintOf({ ...base, lastModified: 'Mon, 01 Dec 2026 10:00:00 GMT' }), a);
});

test('un ETag débil y uno fuerte con el mismo valor son lo mismo; sin validadores también hay huella', () => {
  assert.equal(fingerprintOf({ ...base, etag: 'W/"v1"' }), fingerprintOf(base));
  const { etag: _etag, ...sin } = base;
  void _etag;
  assert.match(fingerprintOf(sin), /^[0-9a-f]{64}$/);
});

test('el texto del enlace no cuenta, solo adónde va', () => {
  assert.equal(fingerprintOf({ ...base, links: [{ url: 'https://github.com/ana', text: 'Mi GitHub' }] }), fingerprintOf(base));
});

test('las URL de scripts y estilos salen del HTML (también las de después de un comentario) y se resuelven', () => {
  const html = `<html><head><link rel="stylesheet" href="/a.css"><link rel="icon" href="/f.ico">
    <link rel="modulepreload" href="chunk.js"><script src="/_next/static/XYZ/app.js" defer></script>
    <!-- <script src="/comentado.js"></script> --><script>var inline = 1</script></head><body><p>Hola</p></body></html>`;
  const page = htmlToPage(html, 'https://ana.dev/');
  assert.deepEqual(page.assets, ['https://ana.dev/_next/static/XYZ/app.js', 'https://ana.dev/a.css', 'https://ana.dev/chunk.js']);
});

test('una cuenta atrás o un reloj no cuentan como un cambio de la página', () => {
  const a = fingerprintOf({ ...base, text: 'Black Friday -33% · Termina en 0d 06h 10m\nHola' });
  assert.equal(fingerprintOf({ ...base, text: 'Black Friday -33% · Termina en 0d 06h 09m\nHola' }), a);
  assert.equal(fingerprintOf({ ...base, text: 'Actualizado a las 12:34:56' }), fingerprintOf({ ...base, text: 'Actualizado a las 12:35:01' }));
  // Pero un cambio de verdad en el texto sí se nota, también en las cifras de años.
  assert.notEqual(fingerprintOf({ ...base, text: 'Con 6 años de experiencia' }), fingerprintOf({ ...base, text: 'Con 7 años de experiencia' }));
});
