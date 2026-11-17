# Notas de trabajo

Convenciones y trampas de este repositorio. Lo que no esté aquí, mirar el código.

## Cómo está montado

```
src/lib/scraper.ts          Playwright: abre la página, mide botones, recorre enlaces, captura
src/lib/lighthouse.ts       PageSpeed API (no Lighthouse local)
src/lib/advisor.ts          Construye el prompt y pide el diagnóstico a OpenRouter
src/lib/utils.ts            Puntuación
src/app/api/audit/route.ts  Orquesta los tres y arma el informe
src/data/reports/*.json     Informes guardados (todos de alvarosolis.dev, son de prueba)
```

Hace falta `OPENROUTER_API_KEY` en `.env.local`. Sin ella el diagnóstico no
sale; el resto del informe sí.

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

## Pendiente conocido: el aprobado falso del scraper

`scraper.ts` envuelve todo el recorrido en un `try/catch` y, si Chromium no
arranca (habitual en el plan gratuito de Vercel: 50 MB de paquete, 10 s de
ejecución), devuelve `links: []` y `buttons: []`.

Aguas abajo eso se convierte en `brokenLinksCount = 0` y
`brokenButtonsCount = 0` — exactamente lo mismo que devuelve un portafolio
impecable. El informe da por aprobadas tres comprobaciones que no llegaron a
ejecutarse.

Lo correcto es que el resultado del scraper distinga tres estados —ejecutado
con hallazgos, ejecutado sin hallazgos, y no ejecutado— y que la interfaz pinte
el tercero como pendiente, no como aprobado. La ausencia de datos no es un
aprobado.
