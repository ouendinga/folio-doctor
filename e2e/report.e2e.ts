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
const WEB = fs.readFileSync(new URL('./fixture-web.json', import.meta.url), 'utf8');
const PROFILE = fs.readFileSync(new URL('./fixture-profile.json', import.meta.url), 'utf8');
const json = (body: string) => ({ status: 200, contentType: 'application/json', body });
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
    let sentWeb: Record<string, unknown> | null = null;
    let sentProfile: Record<string, unknown> | null = null;
    await page.route('**/api/audit', async (route) => {
      sentWeb = route.request().postDataJSON();
      await route.fulfill(json(WEB));
    });
    await page.route('**/api/profile', async (route) => {
      sentProfile = route.request().postDataJSON();
      await route.fulfill(json(PROFILE));
    });

    await page.goto(BASE);
    await noHorizontalScroll(page, 'portada');
    await page.getByPlaceholder('https://tuportafolio.dev').fill('anaperez.example');
    await page.getByPlaceholder(/Usuario de GitHub/).fill('anaperez');
    await page.getByRole('button', { name: 'Analizar' }).click();

    await page.getByRole('heading', { name: 'Ana Pérez' }).waitFor();
    assert.deepEqual(sentWeb, { url: 'anaperez.example' }); // la web no necesita el GitHub
    assert.deepEqual(sentProfile, { url: 'anaperez.example', github: 'anaperez' });

    // 1 · Web
    await page.getByText('1 rotos').waitFor();
    await noHorizontalScroll(page, 'web');
    await page.screenshot({ path: new URL(`${vp.name}-1-web.png`, OUT).pathname, fullPage: true });

    // 2 · Perfil
    await page.getByRole('tab', { name: /Perfil/ }).click();
    await page.getByText('Salud del perfil').waitFor();
    await page.getByText('Backend developer · Java y Kubernetes').waitFor(); // la cita se enseña
    await page.getByText('Repos destacados', { exact: true }).waitFor();
    await noHorizontalScroll(page, 'perfil');
    await page.screenshot({ path: new URL(`${vp.name}-2-perfil.png`, OUT).pathname, fullPage: true });

    // 3 · Mercado: viene relleno con lo deducido y se puede cambiar
    await page.getByRole('tab', { name: /Mercado/ }).click();
    // Primero las conclusiones; el formulario, plegado en una línea de resumen
    await page.getByRole('heading', { name: 'Qué roles se buscan' }).waitFor();
    await page.locator('.profile-chip', { hasText: /\d+ tecnologías/ }).waitFor();
    await page.locator('.board li.yours', { hasText: 'Kubernetes' }).getByText('2,0×').waitFor(); // stack del perfil, con su tensión
    await page.getByText('Ajustar', { exact: true }).click();
    const role = page.getByRole('combobox', { name: /^Rol/ });
    assert.equal(await role.inputValue(), 'Backend Developer');
    assert.equal(await page.getByLabel('Experiencia').inputValue(), '5-10');
    assert.equal(await page.getByRole('button', { name: 'Kubernetes', exact: true }).getAttribute('aria-pressed'), 'true');
    await noHorizontalScroll(page, 'mercado');
    await page.screenshot({ path: new URL(`${vp.name}-3-mercado.png`, OUT).pathname, fullPage: true });

    // Cambiar a frontend: el rol pasa a saturado al momento
    await role.selectOption('Frontend Developer');
    await page.getByText(/más talento que ofertas · Frontend Developer/).waitFor();
    await role.selectOption('Backend Developer');

    // 4 · Salario: el salario se escribe y se sitúa, sin enviarse
    let calls = 0;
    page.on('request', (r) => {
      if (r.url().includes('/api/')) calls++;
    });
    await page.getByRole('tab', { name: /Salario/ }).click();
    await page.getByRole('heading', { name: 'Cuánto cobra Backend Developer' }).waitFor();
    await page.getByRole('heading', { name: 'Backend Developer según la experiencia' }).waitFor(); // los cuatro tramos
    assert.equal(await page.getByRole('button', { name: /De 5 a 9 años/ }).getAttribute('aria-pressed'), 'true');
    await page.getByLabel(/Salario bruto anual a comparar/).fill('42k');
    await page.getByText(/Ese salario está por encima del \d+ % de los perfiles como este/).waitFor();
    assert.equal(calls, 0, 'el salario no debe salir del navegador');
    // Segunda fuente, con su muestra a la vista
    await page.getByRole('heading', { name: 'Segunda opinión' }).waitFor();
    await page.getByText(/17 respuestas/).first().waitFor();
    await page.getByRole('heading', { name: 'Referencia oficial' }).waitFor();
    await page.getByText(/Por encima del \d+ % de los profesionales TIC/).waitFor(); // 42k frente al INE
    await noHorizontalScroll(page, 'salario');
    await page.screenshot({ path: new URL(`${vp.name}-4-salario.png`, OUT).pathname, fullPage: true });

    // 5 · Ficha
    await page.getByRole('tab', { name: /Ficha/ }).click();
    await page.getByText('Lo que más suma').waitFor();
    await page.getByText(/Arreglar 1 enlace roto/).waitFor();
    await page.locator('.ficha').getByText(/Aprender /).first().waitFor(); // propuesta de mercado con su cifra
    await page.getByRole('link', { name: 'CC BY-NC 4.0' }).first().waitFor(); // atribución visible
    await noHorizontalScroll(page, 'ficha');
    await page.screenshot({ path: new URL(`${vp.name}-5-ficha.png`, OUT).pathname, fullPage: true });

    assert.deepEqual(errors, []);
    await page.close();
  });
}

// Los dos análisis van por separado: el perfil se ve aunque la web siga.
test('el perfil llega antes que la web y se puede usar mientras tanto', async () => {
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } });
  let releaseWeb!: () => void;
  const webGate = new Promise<void>((r) => (releaseWeb = r));
  await page.route('**/api/audit', async (route) => {
    await webGate;
    await route.fulfill(json(WEB));
  });
  await page.route('**/api/profile', (route) => route.fulfill(json(PROFILE)));

  await page.goto(BASE);
  await page.getByPlaceholder('https://tuportafolio.dev').fill('anaperez.example');
  await page.getByRole('button', { name: 'Analizar' }).click();

  await page.getByText('Analizando la web').waitFor();
  await page.getByText('El perfil ya está listo.').waitFor();
  await page.getByRole('button', { name: 'Ver el perfil' }).click();
  await page.getByText('Salud del perfil').waitFor();
  await page.getByRole('tab', { name: /Mercado/ }).click();
  await page.getByRole('heading', { name: 'Qué roles se buscan' }).waitFor();
  // La ficha avisa de que falta la web en vez de darla por buena
  await page.getByRole('tab', { name: /Ficha/ }).click();
  await page.getByText(/Falta la web/).waitFor();

  releaseWeb();
  await page.getByRole('tab', { name: /Web/ }).click();
  await page.getByText('1 rotos').waitFor();
  await page.close();
});

test('si el perfil tarda, el mercado se puede rellenar a mano', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.route('**/api/audit', (route) => route.fulfill(json(WEB)));
  await page.route('**/api/profile', () => undefined); // no responde nunca
  await page.goto(BASE);
  await page.getByPlaceholder('https://tuportafolio.dev').fill('anaperez.example');
  await page.getByRole('button', { name: 'Analizar' }).click();
  await page.getByRole('tab', { name: /Mercado/ }).click();
  await page.getByRole('button', { name: 'Rellenar a mano' }).click();
  await page.getByRole('combobox', { name: /^Rol/ }).selectOption('Data Engineer');
  // Sin experiencia la lectura ya sale; la experiencia se pide en un toque
  await page.getByRole('heading', { name: 'Qué roles se buscan' }).waitFor();
  await page.getByText('Falta un dato: los años de experiencia').waitFor();
  await page.locator('.ask-card').getByRole('button', { name: 'De 2 a 4 años' }).click();
  await page.getByRole('heading', { name: /Experiencia: de 2 a 4 años/ }).waitFor();
  assert.equal(await page.getByText('Falta un dato: los años de experiencia').count(), 0);
  await page.getByRole('tab', { name: /Salario/ }).click();
  await page.getByRole('heading', { name: 'Data Engineer según la experiencia' }).waitFor();
  await page.close();
});
