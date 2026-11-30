# Notas de trabajo

Convenciones y trampas de este repositorio. Lo que no esté aquí, mirar el código.

## Cómo está montado

```
src/lib/scraper.ts          Playwright: abre la página, mide botones, recorre enlaces, captura
src/lib/lighthouse.ts       PageSpeed API (no Lighthouse local)
src/lib/advisor.ts          Construye el prompt y pide el diagnóstico a OpenRouter
src/lib/score.ts            Nota de la web (pura)
src/lib/github.ts           API pública de GitHub + resumen (puro salvo fetchGithub)
src/lib/stack.ts            Tecnologías por reglas, con los nombres del informe de Manfred
src/lib/profile.ts          Valida lo que propone el modelo y arma las comprobaciones (puro)
src/lib/profileAudit.ts     Orquesta GitHub + modelo + comprobaciones
src/lib/market.ts           Lectura de mercado con los datos de Manfred (puro, también en el cliente)
src/data/market/*.json      Datos de Manfred (CC BY-NC 4.0), generados por scripts/extraer-manfred.mjs
src/app/api/audit/route.ts  Orquesta todo y arma el informe
src/app/components/         Pestañas del informe e iconos
src/data/reports/*.json     Informes guardados (ignorados en git; sin la parte de perfil)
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

## Resuelto: el aprobado falso del scraper (30-11-2026)

Si Chromium no arrancaba, el scraper devolvía listas vacías y el informe daba
por aprobadas tres pruebas que no se hicieron. Ahora `ScraperResult.ran` dice
si la página llegó a abrirse, la nota de la web no resta lo que no se miró y la
interfaz lo pinta «sin comprobar». Lo mismo con PageSpeed: si falla,
`measured: false` y la nota es `null`, en vez de las cifras inventadas de antes.
