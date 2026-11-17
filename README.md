# FolioDoctor

**Abre tu portafolio en un navegador de verdad, lo usa, y te dice qué arreglar primero.**

### → Funcionando, sin instalar nada: **[foliodoctor.alvarosolis.dev](https://foliodoctor.alvarosolis.dev)**

Un portafolio no se juega su suerte en el Lighthouse. Se la juega en los diez
segundos que dura la primera visita: si se entiende a qué te dedicas, si el
botón de contacto se puede pulsar con el pulgar, si el enlace al proyecto del
que estás orgulloso sigue vivo.

Nada de eso lo mide una métrica estática. Hay que abrir la página y probarla,
que es lo que hace esto: levanta Chromium, recorre el sitio, pulsa cosas y
devuelve una lista de lo que falla ordenada por lo que te cuesta oportunidades.

La metáfora médica no es decorativa: el informe separa lo que hay que operar
hoy de lo que puede esperar a la próxima revisión.

## Qué comprueba

36 puntos repartidos en cinco áreas. Los tres primeros bloques se resuelven
leyendo el DOM y los datos de Lighthouse; los dos últimos exigen un navegador.

| Área | Qué mira |
|---|---|
| Diseño | Unicidad, márgenes y espaciado, saturación visual, modo claro/oscuro nativo, favicon |
| Mensaje y CTA | Si se entiende tu profesión al entrar, orden cronológico inverso de la experiencia, densidad de texto, coherencia del botón |
| SEO y accesibilidad | Contraste legible, robots.txt y sitemap, multi-idioma, OpenGraph, WCAG |
| Rendimiento y seguridad | Peso de recursos, responsive real, HTTPS, errores JavaScript en consola |
| Interacción (Playwright) | Ver abajo |

Las tres pruebas de interacción son las que no salen en ninguna auditoría al uso:

- **Zona táctil de los botones.** Mide el *bounding box* de cada botón y avisa
  si baja de 44x44 px. Un botón que se ve bien en el portátil y no se deja
  pulsar en el móvil es un contacto perdido y no aparece en ninguna métrica.
- **Obstrucción.** Comprueba el estado *hover* para detectar elementos
  encimados que se comen el clic.
- **Enlaces rotos.** Recorre todos los enlaces, internos y externos, de forma
  asíncrona, y verifica que responden `200`/`3xx`.

## Stack

- Next.js 16 (App Router) y TypeScript
- CSS a mano, sin framework de estilos. Es un proyecto que audita Lighthouse:
  sacar menos de 100 sería contarlo mal.
- Playwright con Chromium para las pruebas dinámicas
- Llama 3.3 / Gemini 2.5 vía OpenRouter para redactar el diagnóstico

## Ponerlo en marcha

```bash
git clone https://github.com/ouendinga/folio-doctor.git
cd folio-doctor
npm install
npx playwright install chromium
```

Hace falta una clave de OpenRouter en `.env.local`:

```env
OPENROUTER_API_KEY=tu_api_key
```

Y ya:

```bash
npm run dev
```

En [http://localhost:3000](http://localhost:3000).

## Despliegue

Va en Vercel conectando el repositorio, pero con un aviso: el plan gratuito
limita el paquete a 50 MB y la ejecución a 10 segundos, y Chromium no siempre
entra ahí. Si no consigue levantar el navegador, la aplicación sigue en pie y
devuelve Lighthouse (vía PageSpeed API) y el diagnóstico.

Ojo con eso al leer el informe: ahora mismo, cuando el navegador no arranca,
las pruebas de interacción salen con cero hallazgos, que es lo mismo que
devuelve un sitio impecable. Está pendiente distinguir "no se pudo ejecutar" de
"no hay nada que arreglar" (ver `AGENTS.md`).

Para tener las 36 comprobaciones siempre, la API va en un VPS propio con
Coolify, donde Chromium no tiene límite de tiempo.

## Publicación: por qué esto va como "web de venta"

La política común de publicación de los proyectos separa dos superficies
opuestas: una **web de venta** quiere que la encuentren y la citen (reparto de
lectores automáticos en `robots.txt`, `llms.txt`, legales), y una **aplicación**
no quiere pintar en ningún índice (`Disallow: /` más `noindex`, y nunca
`llms.txt`).

FolioDoctor parece las dos cosas a la vez, y la duda es razonable, así que queda
escrito: **va como web de venta**. Hay una sola página, y esa página es la
presentación del producto —qué mide, en qué se diferencia de un Lighthouse, el
enlace al repositorio— con la herramienta encima, a modo de demostración. No hay
cuenta, ni sesión, ni contenido privado detrás de ninguna dirección: los informes
viven en el estado del navegador y no se publican en ninguna URL. Si no hay nada
privado, no hay nada que esconder de un índice; y como es un proyecto del
portafolio, que lo encuentren es justo lo que se busca.

Lo que de verdad es "aplicación" aquí es **`/api/audit`**, que levanta un
navegador y analiza una web ajena. Eso no es una página, y el `robots.txt` lo
cierra (`Disallow: /api/`): es la parte que la política pide tratar al revés.

Los ficheros:

| Ruta | Dónde vive |
|---|---|
| `/robots.txt` | `public/robots.txt` |
| `/llms.txt` | `public/llms.txt` |
| `/aviso-legal`, `/privacidad` | `src/lib/legal.ts` + los dos *route handlers* |
| `/sitemap.xml` | `src/app/sitemap.ts` |

⚠️ Los dos legales se sirven como **texto plano**, no como página HTML, a
propósito: el comprobador `~/projects/bin/revisar-publicacion` descarta cualquier
respuesta que empiece por `<!doctype html>` (una SPA devuelve su index para
cualquier ruta, y eso le daba falsos positivos). Convertirlos en páginas HTML
"bonitas" rompe la comprobación.

La privacidad dice la verdad, que en esta herramienta no es "no se recoge nada":
no se pide ningún dato personal, pero la dirección que escribe el visitante —y
hasta 3.000 caracteres del texto de esa página— se envían a la API de PageSpeed
de Google y a OpenRouter, y el informe se guarda en el servidor con un
identificador aleatorio.

## Capturas

Landing, con la barra de progreso que emula un electrocardiograma mientras
analiza:

![Landing de FolioDoctor](public/screenshots/foliodoctor-ready.png)

Informe: puntuaciones Lighthouse, capturas de móvil y escritorio lado a lado,
el detalle de interactividad y la receta.

![Informe de FolioDoctor](public/screenshots/foliodoctor-report.png)
