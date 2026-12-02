// Genera la tarjeta social (og:image y twitter:image, 1200×630) con el CSS, la
// fuente y los iconos del propio sitio, y la captura con Playwright. El PNG se
// versiona en src/app/ y Next.js pone solo las etiquetas con URL absoluta
// (metadataBase en layout.tsx). Solo hay que volver a generarla si cambia el diseño.
//
// Uso: npm run build && node scripts/tarjeta-social.mjs
// Sin datos personales: la vista previa la leen Meta, X y WhatsApp.
import { chromium } from 'playwright';
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const chunks = join(root, '.next/static/chunks');
let css;
try {
  css = readdirSync(chunks).filter((f) => f.endsWith('.css')).map((f) => join(chunks, f));
} catch {
  css = [];
}
const cssText = css.map((f) => readFileSync(f, 'utf8')).join('\n');
const fontClass = cssText.match(/\.(outfit_[A-Za-z0-9_-]+__variable)/)?.[1];
if (!css.length || !fontClass) {
  console.error('Falta el CSS compilado con la fuente Outfit: ejecuta antes `npm run build`.');
  process.exit(1);
}

// Los iconos son los mismos datos de Lucide que usa la interfaz (Icon.tsx).
const iconSrc = readFileSync(join(root, 'src/app/components/Icon.tsx'), 'utf8');
const ICONS = JSON.parse(iconSrc.slice(iconSrc.indexOf('{', iconSrc.indexOf('const ICONS')), iconSrc.indexOf('} as const') + 1));
const icon = (name, size) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`)
    .join('')}</svg>`;

const parts = [
  ['globe', 'Web'],
  ['user-round', 'Perfil'],
  ['trending-up', 'Mercado'],
  ['wallet', 'Salario'],
  ['id-card', 'Ficha'],
];

const html = `<!doctype html><html lang="es" class="${fontClass}"><head><meta charset="utf-8">
${css.map((f) => `<link rel="stylesheet" href="${pathToFileURL(f).href}">`).join('\n')}
<style>
  html, body { width: 1200px; height: 630px; margin: 0; overflow: hidden; }
  body { min-height: 0; }
  .card { box-sizing: border-box; width: 1200px; height: 630px; padding: 64px 72px 56px;
    display: grid; grid-template-columns: 1fr auto; grid-template-rows: auto 1fr auto; column-gap: 48px; }
  .card .logo { font-size: 40px; gap: 14px; grid-column: 1 / -1; }
  .card .logo svg { color: var(--color-cyan); }
  .copy { align-self: center; }
  h1 { font-size: 66px; line-height: 1.04; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 22px; color: var(--text-primary); }
  p { font-size: 27px; line-height: 1.4; color: var(--text-secondary); margin: 0; max-width: 650px; font-weight: 400; }
  .rings { align-self: center; display: flex; flex-direction: column; gap: 26px; }
  .rings .health-score-ring { width: 168px; height: 168px; border-width: 6px; }
  .rings .health-score-value { font-size: 58px; }
  .rings .health-score-value span { font-size: 15px; margin-top: 6px; }
  .chips { grid-column: 1 / -1; display: flex; gap: 12px; align-items: center; }
  .chip { display: inline-flex; align-items: center; gap: 9px; font-size: 22px; font-weight: 500; color: var(--text-primary);
    padding: 9px 18px; border: 1px solid var(--border-color); border-radius: var(--radius); background: var(--bg-card); }
  .chip svg { color: var(--color-cyan); }
  .domain { margin-left: auto; font-size: 21px; color: var(--text-muted); }
</style></head><body>
<div class="card">
  <div class="logo">${icon('stethoscope', 44)} FolioDoctor</div>
  <div class="copy">
    <h1>Un portfolio tech,<br>revisado a fondo</h1>
    <p>La web en un navegador de verdad, el perfil y su GitHub, y lo que se cobra ese rol en España.</p>
  </div>
  <div class="rings">
    <div class="health-score-ring warning"><div class="health-score-value">74<span>Web</span></div></div>
    <div class="health-score-ring healthy"><div class="health-score-value">91<span>Perfil</span></div></div>
  </div>
  <div class="chips">
    ${parts.map(([i, t]) => `<span class="chip">${icon(i, 22)} ${t}</span>`).join('')}
    <span class="domain">foliodoctor.alvarosolis.dev</span>
  </div>
</div></body></html>`;

const dir = mkdtempSync(join(tmpdir(), 'tarjeta-'));
try {
  writeFileSync(join(dir, 'tarjeta.html'), html);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(join(dir, 'tarjeta.html')).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const fuente = await page.evaluate(() => document.fonts.check('700 66px Outfit'));
  if (!fuente) throw new Error('La fuente Outfit no cargó: la tarjeta saldría con otra.');
  const out = join(root, 'src/app/opengraph-image.png');
  await page.screenshot({ path: out, type: 'png' });
  await browser.close();
  copyFileSync(out, join(root, 'src/app/twitter-image.png'));
  const alt = 'FolioDoctor: revisión de un portfolio tech (web, perfil, mercado, salario y ficha)';
  writeFileSync(join(root, 'src/app/opengraph-image.alt.txt'), alt);
  writeFileSync(join(root, 'src/app/twitter-image.alt.txt'), alt);
  console.log('Tarjeta escrita en src/app/opengraph-image.png y twitter-image.png (1200×630).');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
