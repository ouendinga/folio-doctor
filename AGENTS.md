# Notas de trabajo

Convenciones y trampas de este repositorio. Lo que no esté aquí, mirar el código.

## Cómo está montado

```
src/lib/scraper.ts          Playwright: abre la página, mide botones, recorre enlaces, captura
src/lib/lighthouse.ts       PageSpeed API (no Lighthouse local)
src/lib/llm.ts              Modelo de OpenRouter (uno solo; OPENROUTER_MODEL lo cambia)
scripts/comprobar-modelo.mjs ¿Sigue existiendo el modelo? CI y cada lunes (workflow «Modelo de IA»)
src/lib/advisor.ts          Construye el prompt y pide el diagnóstico a OpenRouter
src/lib/score.ts            Nota de la web (pura)
src/lib/github.ts           API pública de GitHub + resumen (puro salvo fetchGithub)
src/lib/stack.ts            Tecnologías por reglas, con los nombres del informe de Manfred
src/lib/profile.ts          Valida lo que propone el modelo y arma las comprobaciones (puro)
src/lib/profileAudit.ts     Orquesta GitHub + modelo + comprobaciones
src/lib/safeUrl.ts          Defensa SSRF: toda petición a una URL del usuario pasa por aquí
src/lib/pageReader.ts       Lee la página como HTML para el perfil (sin navegador)
src/lib/market.ts           Lectura de mercado con los datos de Manfred (puro, también en el cliente)
src/data/market/*.json      Datos de mercado; licencia de cada uno en src/data/market/LICENCIAS.md
src/app/api/audit/route.ts  La web: navegador + PageSpeed + receta
src/app/api/profile/route.ts El perfil: HTML + GitHub + modelo (en paralelo con el anterior)
src/app/api/health/route.ts  Salud para Coolify y el vigía (no abre el navegador)
src/app/api/check/route.ts  Antes de analizar: lee la página una vez, filtro «¿es un portfolio?», huella, ¿hay informe guardado?
src/app/api/stats/route.ts  Contador de la portada (webs distintas del historial)
src/lib/portfolioCheck.ts   Filtro «¿es un portfolio?» por reglas (puro): rechaza solo si está claro
src/lib/pageCheck.ts        Lectura única de la página (2 min en memoria) para filtro, huella y perfil
src/lib/fingerprint.ts      Huella de la página (puro): texto + enlaces + ficheros del build
src/lib/memoryPolicy.ts     Plazos (7 d, 365 d, 24 h, 60 min) y regla de reaprovechar (puro)
src/lib/store.ts            SQLite (node:sqlite) en FOLIO_DATA_DIR: informes 7 d, historial de números 1 año
src/lib/memory.ts           Reaprovechar o analizar, y guardar; todo protegido: sin base, se analiza igual
src/lib/evolution.ts        Líneas de fecha y evolución del informe (puro, también en el cliente)
scripts/probar-filtro.mts   Pasa 18 webs reales por el filtro (`node scripts/probar-filtro.mts`)
scripts/probar-portfolios.mts Webs reales por todo el camino vs. la página pintada (`node scripts/probar-portfolios.mts lista.txt`)
scripts/tarjeta-social.mjs  Tarjeta social 1200×630 con el CSS y la fuente del sitio (tras `npm run build`)
src/lib/browserSlots.ts     Turnos: dos Chromium a la vez como mucho
Dockerfile, deploy/desplegar Imagen con Chromium y despliegue en el VPS (README, «Despliegue»)
src/app/components/         Pestañas del informe e iconos
```

Variables: `OPENROUTER_API_KEY` (sin ella no hay receta ni lectura del perfil
por IA; el rol sale por reglas), `PAGESPEED_API_KEY` (opcional; sin ella Google
da 429 a menudo) y `GITHUB_TOKEN` (opcional, solo lectura pública; sin él, 60
consultas por hora por IP).

Comprobar: `npm test` (unidad), `npm run lint`, `npm run typecheck`,
`npm run build` y `BASE_URL=http://localhost:3000 npm run e2e` con la app
arrancada. La CI hace todo eso en cada subida.

## Reglas

- **CSS a mano, sin framework de estilos.** No es una manía: la aplicación
  audita Lighthouse y presume de 100/100. Meter Tailwind o una librería de
  componentes obliga a bajar esa cifra o a mentirla. Si algo necesita estilos,
  van a `globals.css`.
- **Código en inglés, comentarios y textos de interfaz en castellano.**
- **Textos impersonales.** Quien mira el informe puede estar analizando la web
  de otra persona (un reclutador, un mentor, un curioso), así que la interfaz,
  las comprobaciones, las propuestas y la receta de la IA hablan del portfolio
  o de «la persona», nunca de «tú»: «Perfil profesional», no «Tu perfil»;
  «Añadir fechas a la experiencia», no «Pon fechas en tu experiencia»; «Ese
  salario está por encima del 60 %…», no «Cobras más que el 60 %…». Solo se
  tutea lo que es del visitante como usuario: el formulario de la portada y
  los textos legales. El prompt de `advisor.ts` lo exige al modelo.
- **Los legales (`/aviso-legal`, `/privacidad`) son texto plano a propósito.** Se
  sirven con `Content-Type: text/plain` desde dos *route handlers* que leen
  `src/lib/legal.ts`. El comprobador de publicación descarta cualquier respuesta
  con `<!doctype html>`, así que convertirlos en páginas HTML rompe la
  comprobación. El por qué está en el README.
- **Antes de dar por buena una comprobación nueva, probarla contra un sitio que
  falle de verdad.** Una comprobación que nunca ha saltado no está probada.
- **La IA propone, el código decide.** Lo que devuelve el modelo sobre el perfil
  solo vale si trae una cita que aparezca literal en la página
  (`quoteIsInText`); los años se calculan en código; los enumerados son
  cerrados. Las cifras de mercado y salario no las toca nunca el modelo.
- **Nada de aprobados por ausencia.** Lo que no se pudo mirar es `skip`
  («sin comprobar»), no `ok`. Vale para el navegador, PageSpeed y GitHub.
- **Datos de Manfred: citar siempre y sin uso comercial.** La licencia es
  CC BY-NC 4.0. Cada vista que los usa enseña la fuente y la licencia. Usamos
  sus datos, no su método: no portar su índice ni sus fórmulas.
- **Nueva edición del informe de Manfred:** bajar UNA vez el bundle
  (`<script src=…tcr…js>` de la página) y
  `node scripts/extraer-manfred.mjs <bundle> > src/data/market/<nuevo>.json`.
  El script no ejecuta nada (solo lee literales) y falla si cambia la forma.
  Después, `npm test`: hay tests que cuadran cifras con el texto del informe.
- **El salario no sale del navegador.** El e2e lo comprueba.
- **Ninguna pestaña espera a que la persona elija nada.** Mercado, Salario y
  Ficha enseñan lo que no depende de rol ni experiencia (panorama de roles,
  tecnologías, ciudades, la escalera de tu rol por los cuatro tramos) y piden
  lo que falta dentro, en un toque. `readMarket` acepta `role`/`exp` nulos.
- **Los modelos se retiran sin avisar.** El 01-12-2026 `gemini-2.5-flash` daba
  404 y todo salía «por reglas» sin un solo error visible. El nombre vive en
  `src/lib/llm.ts`; `scripts/comprobar-modelo.mjs` lo vigila. Los años tienen
  además su vía por reglas (`yearsFromRules`): frase explícita fuera de citas
  o fechas de la sección de experiencia que llegan a hoy.
- **Toda petición a una dirección que escribe el usuario pasa por
  `safeUrl.ts`** (`safeGet`, `assertPublicHost`). Nada de `fetch` directo a una
  URL ajena, ni excepciones "para desarrollo": se prueba contra webs públicas.
- **Web y perfil son dos flujos.** El perfil no depende del navegador: se lee
  como HTML y solo recurre a Chromium si la página se pinta con JavaScript. Si
  se añade algo al perfil, que funcione con el HTML.
- **Todo Chromium pasa por `browserSlots`.** El contenedor tiene 1 GB: un
  navegador abierto sin turno puede tumbarlo con varios análisis a la vez.
- **Producción es el VPS (Coolify), no Vercel**, desde el 01-12-2026. Se
  despliega con `deploy/desplegar`, nunca a mano en el panel.
- **Stack Overflow es ODbL:** el JSON derivado se publica bajo ODbL y se cita
  con su n. Con menos de 10 respuestas, la celda es `null`.

## Memoria de informes (01-12-2026)

- **Qué se guarda y cuánto** lo dicen `src/lib/memoryPolicy.ts` y `/privacidad`; `tests/memory.test.ts`
  compara el texto con las constantes. **Cambiar un plazo es cambiar los dos.** El historial lleva solo
  números: nada de nombre, ciudad, años ni texto.
- **Si la base no abre, la app sigue**: `getStore()` da `null` y se analiza sin recordar. Nunca una caída.
- **Un informe a medias no se recuerda** (sin navegador, sin PageSpeed, perfil sin modelo o con GitHub
  limitado): repetiría 7 días (24 h el perfil) algo incompleto.
- **La huella no usa ETag ni Last-Modified**: GitHub Pages da validadores distintos según el nodo y la
  misma página «cambiaba» en cada lectura. Tampoco cuentas atrás ni relojes (`VOLATILE`), y en una web
  que se pinta con JavaScript usa el HTML sin pintar (una animación de escritura cambiaba el texto).
  Antes de tocar la huella: leer dos veces cada web de prueba y comprobar que sale la misma.
- **`/api/check` y las rutas de análisis comparten la lectura** (`pageCheck.ts`, 2 min en memoria); el
  filtro se aplica también en el servidor (422), el navegador no es de fiar.
- Local: `FOLIO_DATA_DIR` (por defecto `./.data`, ignorado por git). En Docker, `/data` con volumen con
  nombre (`deploy/desplegar` lo crea en Coolify).

## Resuelto: el aprobado falso del scraper (30-11-2026)

Si Chromium no arrancaba, el scraper devolvía listas vacías y el informe daba
por aprobadas tres pruebas que no se hicieron. Ahora `ScraperResult.ran` dice
si la página llegó a abrirse, la nota de la web no resta lo que no se miró y la
interfaz lo pinta «sin comprobar». Lo mismo con PageSpeed: si falla,
`measured: false` y la nota es `null`, en vez de las cifras inventadas de antes.
