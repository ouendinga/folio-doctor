// E2E de la interfaz: la API se sustituye por un informe ficticio (sin datos de
// nadie real), así se prueba lo que ve la persona sin depender de PageSpeed,
// GitHub ni del modelo. Corre en móvil (360 px) y en escritorio.
//
//   BASE_URL=http://localhost:3000 node --test e2e/*.e2e.ts
//
// Las capturas quedan en e2e/out/ para mirarlas (no se versionan).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const FIXTURE = fs.readFileSync(new URL('./fixture-report.json', import.meta.url), 'utf8');
const OUT = new URL('./out/', import.meta.url);
fs.mkdirSync(OUT, { recursive: true });

let browser: Browser;
before(async () => {
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
});

const VIEWPORTS = [
  { name: 'movil', width: 360, height: 780 },
  { name: 'escritorio', width: 1280, height: 900 },
];

async function noHorizontalScroll(page: Page, where: string) {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  assert.ok(sw <= iw, `${where}: la página se sale de lado (${sw} > ${iw} px)`);
  // Lo que se sale de su contenedor sin llegar a desbordar la ventana tampoco
  // vale (una rejilla que empuja una tarjeta fuera de su fila, p. ej.).
  // Cada elemento contra la caja de contenido de su padre.
  const escaped = await page.evaluate(() => {
    const out: string[] = [];
    for (const card of document.querySelectorAll('.detail-section-card, .ficha, .clinic-header-card')) {
      if (!(card as HTMLElement).getBoundingClientRect().width) continue;
      for (const el of card.querySelectorAll('*')) {
        const parent = el.parentElement!;
        const ps = getComputedStyle(parent);
        if (ps.overflowX !== 'visible' || getComputedStyle(el).position === 'absolute') continue;
        const r = el.getBoundingClientRect();
        const limit = parent.getBoundingClientRect().right - parseFloat(ps.paddingRight) - parseFloat(ps.borderRightWidth);
        if (r.width && r.right > limit + 1) out.push(`${(el as HTMLElement).className || el.tagName} (${Math.round(r.right - limit)} px)`);
      }
    }
    return out.slice(0, 5);
  });
  assert.deepEqual(escaped, [], `${where}: elementos que se salen de su contenedor`);
}

for (const vp of VIEWPORTS) {
  test(`informe completo en ${vp.name}`, async () => {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    let sent: Record<string, unknown> | null = null;
    await page.route('**/api/audit', async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: 'application/json', body: FIXTURE });
    });

    await page.goto(BASE);
    await noHorizontalScroll(page, 'portada');
    await page.getByPlaceholder('https://tuportafolio.dev').fill('anaperez.example');
    await page.getByPlaceholder(/Usuario de GitHub/).fill('anaperez');
    await page.getByRole('button', { name: 'Analizar' }).click();

    await page.getByRole('heading', { name: 'Ana Pérez' }).waitFor();
    assert.deepEqual(sent, { url: 'anaperez.example', github: 'anaperez' });

    // 1 · Web
    await page.getByText('1 rotos').waitFor();
    await noHorizontalScroll(page, 'web');
    await page.screenshot({ path: new URL(`${vp.name}-1-web.png`, OUT).pathname, fullPage: true });

    // 2 · Perfil
    await page.getByRole('tab', { name: /Perfil/ }).click();
    await page.getByText('Salud del perfil').waitFor();
    await page.getByText('Backend developer · Java y Kubernetes').waitFor(); // la cita se enseña
    await page.getByText('Repos que enseñarías').waitFor();
    await noHorizontalScroll(page, 'perfil');
    await page.screenshot({ path: new URL(`${vp.name}-2-perfil.png`, OUT).pathname, fullPage: true });

    // 3 · Mercado: viene relleno con lo deducido y se puede cambiar
    await page.getByRole('tab', { name: /Mercado/ }).click();
    await page.getByRole('heading', { name: 'Tu lugar en el mercado', exact: true }).waitFor();
    const role = page.getByLabel('Rol');
    assert.equal(await role.inputValue(), 'Backend Developer');
    assert.equal(await page.getByLabel('Experiencia').inputValue(), '5-10');
    await page.getByText(/Tu stack: Java, Kubernetes/).waitFor(); // resumen plegado
    await page.getByText('Cambiar', { exact: true }).click();
    assert.equal(await page.getByRole('button', { name: 'Kubernetes', exact: true }).getAttribute('aria-pressed'), 'true');
    await page.getByText('Más ofertas que talento').first().waitFor(); // Kubernetes 2,0×
    await noHorizontalScroll(page, 'mercado');
    await page.screenshot({ path: new URL(`${vp.name}-3-mercado.png`, OUT).pathname, fullPage: true });

    // Cambiar a frontend: el rol pasa a saturado al momento
    await role.selectOption('Frontend Developer');
    await page.getByText('Más talento que ofertas').first().waitFor();
    await role.selectOption('Backend Developer');

    // 4 · Salario: el salario se escribe y se sitúa, sin enviarse
    let calls = 0;
    page.on('request', (r) => {
      if (r.url().includes('/api/')) calls++;
    });
    await page.getByRole('tab', { name: /Salario/ }).click();
    await page.getByText('Cuánto cobra tu rol').waitFor();
    await page.getByLabel(/Tu salario bruto anual/).fill('42k');
    await page.getByText(/Cobras más que el \d+ % de los perfiles como el tuyo/).waitFor();
    assert.equal(calls, 0, 'el salario no debe salir del navegador');
    await noHorizontalScroll(page, 'salario');
    await page.screenshot({ path: new URL(`${vp.name}-4-salario.png`, OUT).pathname, fullPage: true });

    // 5 · Ficha
    await page.getByRole('tab', { name: /Ficha/ }).click();
    await page.getByText('Lo que más te suma').waitFor();
    await page.getByText(/Arregla 1 enlace roto/).waitFor();
    await page.getByText(/Aprende /).first().waitFor(); // propuesta de mercado con su cifra
    await page.getByRole('link', { name: 'CC BY-NC 4.0' }).first().waitFor(); // atribución visible
    await noHorizontalScroll(page, 'ficha');
    await page.screenshot({ path: new URL(`${vp.name}-5-ficha.png`, OUT).pathname, fullPage: true });

    assert.deepEqual(errors, []);
    await page.close();
  });
}
