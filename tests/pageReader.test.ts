import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkUrlShape, isPublicAddress, normalizeTargetUrl, safeLookup, UnsafeUrlError } from '../src/lib/safeUrl.ts';
import { decodeEntities, htmlToPage } from '../src/lib/pageReader.ts';

test('SSRF: privadas, locales y metadatos de la nube fuera', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.9', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:169.254.169.254']) {
    assert.equal(isPublicAddress(ip), false, ip);
  }
  for (const ip of ['8.8.8.8', '76.76.21.241', '2606:4700:4700::1111']) assert.equal(isPublicAddress(ip), true, ip);
  assert.equal(isPublicAddress('no-es-ip'), false);
});

test('SSRF: forma de la dirección', () => {
  assert.throws(() => checkUrlShape('file:///etc/passwd'), UnsafeUrlError);
  assert.throws(() => checkUrlShape('http://127.0.0.1/'), UnsafeUrlError);
  assert.throws(() => checkUrlShape('http://[::1]/'), UnsafeUrlError);
  assert.throws(() => checkUrlShape('http://localhost:3000/'), UnsafeUrlError);
  assert.throws(() => checkUrlShape('https://ejemplo.com:22/'), UnsafeUrlError);
  assert.throws(() => checkUrlShape('https://user:pass@ejemplo.com/'), UnsafeUrlError);
  assert.equal(normalizeTargetUrl('anaperez.dev').toString(), 'https://anaperez.dev/');
  // Otro esquema no se convierte en «https://ftp//…» (pasaba hasta el 07-12-2026): se rechaza con su motivo.
  assert.throws(() => normalizeTargetUrl('ftp://anaperez.dev'), /http o https/);
  assert.throws(() => normalizeTargetUrl('file:///etc/passwd'), /http o https/);
  assert.equal(normalizeTargetUrl('  HTTPS://AnaPerez.dev  ').toString(), 'https://anaperez.dev/');
});

test('SSRF: el lookup de la conexión rechaza nombres que resuelven a privadas', async () => {
  // "localhost" resuelve a 127.0.0.1 / ::1 sin salir a la red.
  const err = await new Promise((resolve) => safeLookup('localhost', {}, (e) => resolve(e)));
  assert.ok(err instanceof UnsafeUrlError);
});

const HTML = `<!doctype html><html><head><title>Ana Pérez · Backend</title>
<meta name="description" content="Backend developer en Barcelona">
<style>.x{color:red}</style><script>window.secret = "no debe salir"</script></head>
<body><nav><a href="/">Inicio</a> <a href="#proyectos">Proyectos</a></nav>
<header><h1>Ana P&eacute;rez</h1><p>Backend developer &middot; Java y Kubernetes</p></header>
<!-- comentario oculto -->
<section id="proyectos"><h2>Proyectos</h2><ul>
<li><a href="https://github.com/anaperez/ticketeo" title="Repo de Ticketeo"><svg><path d="M0"/></svg></a> Ticketeo</li>
<li><a href='https://rutas.example/'>Rutas&nbsp;Verdes</a></li></ul></section>
<footer><a href="mailto:ana@anaperez.dev">Escríbeme</a> &copy; 2026</footer></body></html>`;

test('HTML a texto: sin scripts, estilos ni comentarios; bloques en líneas', () => {
  const p = htmlToPage(HTML, 'https://anaperez.dev/');
  assert.equal(p.title, 'Ana Pérez · Backend');
  assert.equal(p.description, 'Backend developer en Barcelona');
  assert.ok(p.text.includes('Ana Pérez'));
  assert.ok(p.text.includes('Backend developer · Java y Kubernetes'));
  assert.ok(!p.text.includes('secret'));
  assert.ok(!p.text.includes('comentario oculto'));
  assert.ok(!p.text.includes('color:red'));
  assert.ok(p.text.split('\n').length > 4);
});

test('HTML a enlaces: relativos resueltos, mailto intacto, texto o título', () => {
  const { links } = htmlToPage(HTML, 'https://anaperez.dev/');
  const urls = links.map((l) => l.url);
  assert.ok(urls.includes('https://anaperez.dev/'));
  assert.ok(urls.includes('#proyectos'));
  assert.ok(urls.includes('mailto:ana@anaperez.dev'));
  assert.equal(links.find((l) => l.url.includes('ticketeo'))!.text, 'Repo de Ticketeo'); // sin texto: su title
  assert.equal(links.find((l) => l.url.startsWith('https://rutas'))!.text, 'Rutas Verdes');
});

test('entidades', () => {
  assert.equal(decodeEntities('Dise&ntilde;o &amp; c&#243;digo &#x2014; 5&euro;'), 'Diseño & código — 5€');
  assert.equal(decodeEntities('&desconocida;'), '&desconocida;');
});

test('GitHub y LinkedIn declarados en JSON-LD (sameAs) o en <link rel="me"> cuentan como enlaces', () => {
  // Muchas webs los declaran así además de (o en vez de) un icono enlazado.
  const html = `<html><head><title>Ana</title>
    <link rel="me" href="https://github.com/anaperez">
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"Person","name":"Ana Pérez","sameAs":["https://www.linkedin.com/in/anaperez","https://x.com/anaperez"]}</script>
    </head><body><p>Hola, soy Ana.</p></body></html>`;
  const urls = htmlToPage(html, 'https://anaperez.dev/').links.map((l) => l.url);
  assert.ok(urls.includes('https://github.com/anaperez'), urls.join(' '));
  assert.ok(urls.includes('https://www.linkedin.com/in/anaperez'), urls.join(' '));
  // Un JSON-LD roto no rompe la lectura.
  assert.doesNotThrow(() => htmlToPage('<script type="application/ld+json">{roto</script><p>x</p>', 'https://a.example/'));
});
