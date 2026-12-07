import type { LinkAuditResult, ButtonAuditResult, ConsoleMessageResult } from './types.ts';
import { assertPublicHost, safeGet, UnsafeUrlError } from './safeUrl.ts';
import type { Page } from 'playwright';
import { browserSlots } from './browserSlots.ts';

// Playwright cierra sus navegadores al recibir SIGTERM. En el relevo de Coolify
// eso dejaba sin navegador los análisis que el contenedor viejo aún estaba
// terminando (medido el 01-12-2026: «sin comprobar» en 3 s). El apagado es de
// lifecycle.ts; al salir el proceso, Playwright mata igualmente sus hijos.
const KEEP_ON_SIGNALS = { handleSIGTERM: false, handleSIGINT: false, handleSIGHUP: false } as const;

// Cuánto espera un análisis a que haya navegador libre antes de rendirse.
const SLOT_WAIT_MS = 90_000;

// Lo que pida la página dentro del navegador también pasa por la defensa SSRF:
// una web puede cargar una imagen de 169.254.169.254 para que la pida el servidor.
async function blockPrivateRequests(page: Page) {
  const verdict = new Map<string, Promise<boolean>>();
  await page.route('**/*', async (route) => {
    let host = '';
    try {
      const u = new URL(route.request().url());
      if (u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
      host = u.hostname;
      if (!verdict.has(host)) verdict.set(host, assertPublicHost(u).then(() => true, () => false));
    } catch {
      return route.abort();
    }
    return (await verdict.get(host)) ? route.continue() : route.abort('blockedbyclient');
  });
}

// Lectura ligera con navegador (texto y enlaces), para el perfil cuando la web
// se pinta con JavaScript. null si aquí no hay navegador.
type BrowserRead = { text: string; links: { url: string; text: string }[]; status: number };

export async function readPageInBrowser(targetUrl: string): Promise<BrowserRead | null> {
  const release = await browserSlots.acquire(SLOT_WAIT_MS);
  if (!release) return null;
  try {
    // Un corte de red momentáneo (ERR_NETWORK_CHANGED, conexión reiniciada) no debe dejar la web sin leer.
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await readInBrowser(targetUrl);
      if (r !== 'retry') return r;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    return null;
  } finally {
    release();
  }
}

async function readInBrowser(targetUrl: string): Promise<BrowserRead | null | 'retry'> {
  let playwright;
  try {
    playwright = await import('playwright');
    await assertPublicHost(new URL(targetUrl));
  } catch {
    return null;
  }
  let browser;
  try {
    browser = await playwright.chromium.launch({ headless: true, ...KEEP_ON_SIGNALS });
    const page = await browser.newPage();
    await blockPrivateRequests(page);
    const res = await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
    // Las webs que se pintan con JavaScript tardan: se espera a que haya texto (8 s como mucho; antes,
    // 1,5 s fijos y jacekjeznach.com salía con 280 caracteres).
    await page.waitForFunction(() => (document.body?.innerText.length ?? 0) >= 200, undefined, { timeout: 8000 }).catch(() => undefined);
    // Hasta el pie, que es donde suelen estar GitHub, LinkedIn y el correo; algunas webs lo pintan al llegar.
    await page
      .evaluate(async () => {
        for (let y = 0; y < Math.min(document.body.scrollHeight, 20000); y += 900) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 100));
        }
        window.scrollTo(0, document.body.scrollHeight);
      })
      .catch(() => undefined);
    await page.waitForTimeout(800);
    const read = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a')).map((a) => ({ url: a.href, text: (a.innerText || a.getAttribute('aria-label') || a.title || '').trim() }));
      // Perfiles declarados aparte (JSON-LD «sameAs» y <link rel="me">), como en htmlToPage.
      const declared: string[] = [];
      for (const s of Array.from(document.querySelectorAll('script[type="application/ld+json"]'))) {
        try {
          const walk = (o: unknown): void => {
            if (Array.isArray(o)) return o.forEach(walk);
            if (!o || typeof o !== 'object') return;
            const r = o as Record<string, unknown>;
            if (r.sameAs) declared.push(...([] as unknown[]).concat(r.sameAs).filter((x): x is string => typeof x === 'string'));
            Object.values(r).forEach(walk);
          };
          walk(JSON.parse(s.textContent || ''));
        } catch {
          /* JSON-LD roto */
        }
      }
      for (const l of Array.from(document.querySelectorAll('link[rel~="me"]'))) declared.push((l as HTMLLinkElement).href);
      for (const url of declared) if (/^https?:/i.test(url) && !links.some((l) => l.url === url)) links.push({ url, text: '' });
      return { text: document.body?.innerText || '', links };
    });
    return { ...read, status: res?.status() ?? 200 };
  } catch (e) {
    return /net::ERR_(NETWORK_CHANGED|CONNECTION_RESET|CONNECTION_CLOSED|NETWORK_IO_SUSPENDED|INTERNET_DISCONNECTED)/.test(String(e)) ? 'retry' : null;
  } finally {
    await browser?.close().catch(() => undefined);
  }
}

export interface ScraperResult {
  // false = el navegador no llegó a abrir la página. Sin esto, "0 enlaces rotos"
  // significaba lo mismo para una web impecable que para una que no se miró.
  ran: boolean;
  links: LinkAuditResult[];
  buttons: ButtonAuditResult[];
  consoleErrors: ConsoleMessageResult[];
  pageText: string;
  screenshots: {
    desktop?: string;
    mobile?: string;
  };
}

const NOT_RUN: ScraperResult = { ran: false, links: [], buttons: [], consoleErrors: [], pageText: '', screenshots: {} };

export async function runScraper(targetUrl: string): Promise<ScraperResult> {
  const release = await browserSlots.acquire(SLOT_WAIT_MS);
  if (!release) {
    console.warn('[FolioDoctor] Sin navegador libre a tiempo; las pruebas de navegador quedan sin hacer.');
    return NOT_RUN;
  }
  try {
    return await scrape(targetUrl);
  } finally {
    release();
  }
}

async function scrape(targetUrl: string): Promise<ScraperResult> {
  let playwright;
  try {
    playwright = await import('playwright');
  } catch (importError) {
    console.warn('[FolioDoctor] Playwright no está disponible en este entorno, usando modo degradado (PageSpeed + IA):', importError);
    return {
      ran: false,
      links: [],
      buttons: [],
      consoleErrors: [],
      pageText: '',
      screenshots: {}
    };
  }

  const { chromium } = playwright;
  const oldPreload = process.env.LD_PRELOAD;
  const oldLibraryPath = process.env.LD_LIBRARY_PATH;
  if (oldPreload) delete process.env.LD_PRELOAD;
  if (oldLibraryPath) delete process.env.LD_LIBRARY_PATH;

  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      ...KEEP_ON_SIGNALS,
      env: {
        ...process.env,
        LD_PRELOAD: '',
        LD_LIBRARY_PATH: '',
      }
    });
  } catch (launchError) {
    console.warn('[FolioDoctor] Chromium no arrancó; las pruebas de navegador quedan sin hacer:', launchError);
    return { ran: false, links: [], buttons: [], consoleErrors: [], pageText: '', screenshots: {} };
  } finally {
    if (oldPreload) process.env.LD_PRELOAD = oldPreload;
    if (oldLibraryPath) process.env.LD_LIBRARY_PATH = oldLibraryPath;
  }

  const links: LinkAuditResult[] = [];
  const buttons: ButtonAuditResult[] = [];
  const consoleErrors: ConsoleMessageResult[] = [];
  let pageText = '';
  let ran = false;
  let desktopScreenshot = '';
  let mobileScreenshot = '';

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    });

    const page = await context.newPage();
    await assertPublicHost(new URL(targetUrl));
    await blockPrivateRequests(page);

    // Listen to console errors
    page.on('pageerror', (err) => {
      consoleErrors.push({
        type: 'uncaught-error',
        text: err.message,
        location: err.stack
      });
    });

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push({
          type: 'console-error',
          text: msg.text(),
          location: msg.location()?.url
        });
      }
    });

    // Navigate to page
    await page.goto(targetUrl, { waitUntil: 'load', timeout: 30000 });
    // Wait an extra 2 seconds for dynamic rendering
    await page.waitForTimeout(2000);

    // Extract Page Text
    pageText = await page.evaluate(() => document.body.innerText || '');
    // La página abrió: a partir de aquí, lo que no se encuentre es que no está.
    ran = true;

    // 1. Audit Links
    const rawLinks = await page.evaluate(() => {
      const anchors = Array.from(document.querySelectorAll('a'));
      return anchors.map((a, idx) => ({
        href: a.getAttribute('href') || '',
        text: (a.innerText || a.getAttribute('title') || `Enlace #${idx}`).trim(),
        outerHTML: a.outerHTML
      }));
    });

    const targetUrlObj = new URL(targetUrl);

    // Run parallel fetch checks for valid http(s) links
    const linkPromises = rawLinks.map(async (raw) => {
      const { href, text } = raw;
      if (!href) {
        return { url: '', text: 'Enlace vacío', status: 'N/A', ok: false, type: 'internal' as const };
      }

      // Handle relative paths
      let resolvedUrl = href;
      try {
        resolvedUrl = new URL(href, targetUrl).toString();
      } catch {
        // Not a parseable URL (e.g. mailto:, tel:, #)
        if (href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('#')) {
          return { url: href, text, status: 'Protocolo', ok: true, type: 'internal' as const };
        }
        return { url: href, text, status: 'Invalido', ok: false, type: 'internal' as const };
      }

      const isExternal = new URL(resolvedUrl).hostname !== targetUrlObj.hostname;
      const linkType = isExternal ? ('external' as const) : ('internal' as const);

      if (href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('#')) {
        return { url: resolvedUrl, text, status: 'Protocolo', ok: true, type: linkType };
      }

      // LinkedIn is heavily rate-limited and blocks standard scrapers (HTTP 999). Bypass external fetch checks.
      if (resolvedUrl.includes('linkedin.com')) {
        return {
          url: resolvedUrl,
          text,
          status: 999,
          ok: true,
          type: linkType
        };
      }

      try {
        // Con la defensa SSRF: un enlace a una red privada no se pide (y para
        // quien visita la web tampoco funciona: cuenta como roto).
        const response = await safeGet(resolvedUrl, { maxBytes: 64_000, timeoutMs: 5000 });
        return {
          url: resolvedUrl,
          text,
          status: response.status,
          ok: (response.status >= 200 && response.status < 400) || response.status === 999,
          type: linkType
        };
      } catch (e: unknown) {
        return {
          url: resolvedUrl,
          text,
          status: e instanceof UnsafeUrlError ? 'Red privada' : e instanceof Error ? e.message : 'Error de red',
          ok: false,
          type: linkType
        };
      }
    });

    const auditedLinks = await Promise.all(linkPromises);
    links.push(...auditedLinks.filter(l => l.url !== ''));

    // 2. Audit Buttons & CTAs
    const buttonElements = page.locator('button, [role="button"], a.btn, a.button, input[type="button"], input[type="submit"]');
    const buttonCount = await buttonElements.count();

    for (let i = 0; i < buttonCount; i++) {
      const btn = buttonElements.nth(i);
      try {
        const boundingBox = await btn.boundingBox();
        const text = (await btn.innerText() || await btn.getAttribute('value') || await btn.getAttribute('title') || 'Botón sin texto').trim();
        const tag = (await btn.evaluate(node => node.tagName)) as ButtonAuditResult['tag'];

        const issues: string[] = [];
        let hasHover = false;
        let isClickableAreaOk = true;

        if (!boundingBox || boundingBox.width === 0 || boundingBox.height === 0 || !await btn.isVisible()) {
          // Skip invisible/hidden buttons (such as in closed panels) to avoid false positives
          continue;
        }

        // Skip buttons that are completely offscreen (e.g. translated panels) to avoid false positives
        const isOffscreen = boundingBox.x >= 1280 || boundingBox.y >= 800 || (boundingBox.x + boundingBox.width) <= 0 || (boundingBox.y + boundingBox.height) <= 0;
        if (isOffscreen) {
          continue;
        }
        
        // Mobile accessibility recommends at least 44x44px target sizes
        if (boundingBox.width < 44 || boundingBox.height < 44) {
          issues.push(`Área táctil muy pequeña (${Math.round(boundingBox.width)}x${Math.round(boundingBox.height)}px). El estándar es mínimo 44x44px.`);
          isClickableAreaOk = false;
        }

        // Test Hover transition
        if (boundingBox && boundingBox.width > 0 && boundingBox.height > 0) {
          try {
            await btn.hover({ timeout: 1000 });
            hasHover = true;
          } catch {
            issues.push('No se pudo simular hover (puede estar obstruido por otro elemento).');
            hasHover = false;
          }
        }

        buttons.push({
          selector: `btn-${i}`,
          text,
          tag: ['BUTTON', 'A', 'DIV', 'SPAN', 'INPUT'].includes(tag) ? tag : 'BUTTON',
          hasHover,
          isClickableAreaOk,
          issues
        });
      } catch (e) {
        console.error('Error auditing individual button:', e);
      }
    }

    // Take Desktop Screenshot
    const desktopBuffer = await page.screenshot({ type: 'jpeg', quality: 80 });
    desktopScreenshot = desktopBuffer.toString('base64');

    // Change viewport to Mobile and take mobile screenshot
    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForTimeout(1000);
    const mobileBuffer = await page.screenshot({ type: 'jpeg', quality: 80 });
    mobileScreenshot = mobileBuffer.toString('base64');

  } catch (error) {
    console.error('Scraper error:', error);
  } finally {
    if (browser) {
      try {
        await browser.close();
      } catch (closeError) {
        console.error('Error closing browser:', closeError);
      }
    }
  }

  return {
    ran,
    links,
    buttons,
    consoleErrors,
    pageText,
    screenshots: {
      desktop: desktopScreenshot ? `data:image/jpeg;base64,${desktopScreenshot}` : undefined,
      mobile: mobileScreenshot ? `data:image/jpeg;base64,${mobileScreenshot}` : undefined
    }
  };
}
