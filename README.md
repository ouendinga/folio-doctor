# FolioDoctor

**Abre un portafolio en un navegador de verdad, lo usa, y dice qué arreglar primero. Después valora el perfil y el GitHub de la persona, y lo sitúa en el mercado tech español: cuánto cobra su rol y qué le suma.**

### → Funcionando, sin instalar nada: **[foliodoctor.alvarosolis.dev](https://foliodoctor.alvarosolis.dev)**

Un portafolio no se juega su suerte en el Lighthouse. Se la juega en los diez
segundos que dura la primera visita: si se entiende a qué se dedica la persona, si
el botón de contacto se puede pulsar con el pulgar, si el enlace a su proyecto
más orgulloso sigue vivo.

Nada de eso lo mide una métrica estática. Hay que abrir la página y probarla,
que es lo que hace esto: levanta Chromium, recorre el sitio, pulsa cosas y
devuelve una lista de lo que falla ordenada por lo que cuesta en oportunidades.

La metáfora médica no es decorativa: el informe separa lo que hay que operar
hoy de lo que puede esperar a la próxima revisión.

## Qué comprueba

36 puntos repartidos en cinco áreas. Los tres primeros bloques se resuelven
leyendo el DOM y los datos de Lighthouse; los dos últimos exigen un navegador.

| Área | Qué mira |
|---|---|
| Diseño | Unicidad, márgenes y espaciado, saturación visual, modo claro/oscuro nativo, favicon |
| Mensaje y CTA | Si se entiende la profesión al entrar, orden cronológico inverso de la experiencia, densidad de texto, coherencia del botón |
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

## Perfil y mercado

Una web bonita no basta si detrás no hay proyectos, contacto y un GitHub que lo
respalde, ni sirve de mucho sin saber en qué mercado juegas. El informe sigue
cinco pasos, como una consulta: **Web · Perfil · Mercado · Salario · Ficha**.

**Perfil.** Comprobaciones con regla fija, cada una con su arreglo:

| Dónde | Qué mira |
|---|---|
| La web | Si se entiende el rol en lo primero que se lee, correo a un clic, LinkedIn, CV, al menos tres proyectos, enlace a GitHub, experiencia y ubicación |
| GitHub | Perfil completo, README de perfil, que enlace a la web, actividad en 90 días, README, descripción, demo y licencia en los repos destacados, y si el stack que se vende en la web se ve en el código |

La IA solo **propone** el rol, los años, la ciudad y el inglés, y cada dato se
acepta únicamente si trae una **cita literal** de la página (se enseña al lado).
Los años los calcula el código, no el modelo. Lo que no se pudo mirar sale
«sin comprobar», nunca aprobado.

**Mercado y salario.** Con lo deducido se rellena sola una lectura de mercado
(rol, experiencia, ciudad, inglés, modalidad, stack) que se puede corregir; se
recalcula al momento en el navegador. Sale la **tensión** del rol y de cada
tecnología (% de ofertas que la piden entre % de talento que la tiene), la
mediana ofertada de su nivel, su rol y su ciudad, lo que pide su casilla para
cambiar de trabajo y los percentiles de lo que se cobra. Si se escribe un
salario a comparar, se ve en qué percentil queda: **no sale del navegador**.

**Ficha.** Web, perfil y mercado en una tarjeta, con lo que más suma
ordenado: lo roto de la web, lo que falla del perfil y lo que proponen los datos
(«Aprender Azure: la piden el 17,6 % de las ofertas y la usa el 10,5 % del
talento»). Se descarga en Markdown o PDF.

### Dos análisis a la vez

La web (navegador + PageSpeed, lo lento) y el perfil (la página leída como HTML
+ GitHub + modelo) se piden en paralelo y cada pestaña se pinta cuando llega lo
suyo: el perfil suele estar en unos segundos, mientras la web sigue. El perfil
no necesita navegador, así que funciona también donde Chromium no arranca.

Toda petición a una dirección que escribe el usuario —la página, sus enlaces y
lo que esa página carga dentro del navegador— pasa por una defensa SSRF
(`src/lib/safeUrl.ts`): solo IP públicas, validadas en la propia conexión, y
cada redirección revalidada.

### De dónde salen las cifras

Del [Tech Career Report 2026 de Manfred](https://www.getmanfred.com/tech-career-report)
(127.665 profesionales y 167.645 ofertas tech de TheirStack), con licencia
[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.es). La idea
de las tres preguntas —¿cobro lo que debería?, ¿cuánto cobra mi rol?, ¿qué hago
ahora?— también es suya; aquí la diferencia es que la lectura se rellena sola a
partir de la web y el GitHub.

Se usan sus **datos**, citados en cada vista; no su código ni su índice de
posición. La tensión, la mediana por franjas y el percentil son cálculos propios
y están en `src/lib/market.ts`, con tests que cuadran el resultado con las
cifras que publica el informe (p. ej. un backend con 10+ años pide 57.700 €).
**Por esa licencia, FolioDoctor no puede tener uso comercial mientras use estos
datos.**

Como **segunda opinión** del salario y del uso de cada tecnología, la
[Stack Overflow Developer Survey 2025](https://survey.stackoverflow.co/2025/),
solo quien responde desde España (717 respuestas, 544 con salario), bajo
[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Es una muestra
mucho menor: se enseña siempre con su número de respuestas, y por debajo de 10
no se enseña.

Y como **referencia oficial**, el INE (Encuesta de Estructura Salarial 2022:
profesionales de las tecnologías de la información, mediana 41.846 € frente a
22.383 € del total de ocupaciones; CC BY 4.0) y Eurostat (España frente a la
UE-27 en el sector de información y comunicaciones). Son de 2022 y de toda la
plantilla asalariada, sin rol ni experiencia: sirven para situar, no para
afinar, y la interfaz lo dice.

Licencias de cada fichero en `src/data/market/LICENCIAS.md`. Los scripts que
los generan están en `scripts/` (`extraer-manfred.mjs`,
`extraer-stackoverflow.py`, `extraer-oficiales.py`).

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

Hace falta una clave de OpenRouter en `.env.local`; las otras dos son
opcionales pero recomendables:

```env
OPENROUTER_API_KEY=tu_api_key
PAGESPEED_API_KEY=clave_de_google   # sin ella, PageSpeed responde 429 a menudo
GITHUB_TOKEN=token_solo_lectura     # sin él, 60 consultas a GitHub por hora y por IP
```

Y ya:

```bash
npm run dev
```

En [http://localhost:3000](http://localhost:3000).

## Pruebas

```bash
npm test            # unidad (node --test): mercado, perfil, GitHub, nota
npm run lint
npm run typecheck
npm run build
BASE_URL=http://localhost:3000 npm run e2e   # con la app arrancada
```

El e2e recorre las cinco pestañas en 360 px y en escritorio con un informe
ficticio, comprueba que nada se sale de su contenedor y que el salario no se
envía. La CI (`.github/workflows/ci.yml`) lo pasa todo en cada subida y guarda
las capturas.

## Despliegue

Desde el 01-12-2026 vive en el VPS propio (Hetzner, Alemania) con Coolify, con
Chromium dentro de la imagen. En Vercel el navegador no arrancaba y el análisis
de la web salía cojo.

```bash
deploy/desplegar   # desde main limpio y empujado; se puede repetir
```

**CI/CD.** Cada subida pasa la CI de GitHub (`.github/workflows/ci.yml`: lint,
tipos, pruebas, build y e2e a 360 px y en escritorio). `deploy/desplegar` **no
despliega un commit sin la CI en verde**: si está en marcha la espera, y si
falló se para. Tras desplegar comprueba la salud y las páginas, y deja en el VPS
la versión actual y la anterior (para volver atrás) y borra las demás.

El script compila el `Dockerfile` (Next en modo standalone sobre Debian, con
el Chromium sin interfaz de la misma versión de Playwright), lo sube al
registro local del VPS y lo despliega en la aplicación `foliodoctor` del
proyecto `folio-doctor` de Coolify. Coolify hace el relevo en caliente: el
contenedor nuevo arranca, pasa la salud (`/api/health`) y solo entonces quita
el viejo. El viejo no se va de golpe (`src/lib/lifecycle.ts`): pone su salud en
503 para que Traefik deje de mandarle, sigue atendiendo, termina los análisis
en curso y sale (como mucho a los 27 s; Coolify lo mataría a los 30). Si aun así
una petición se pierde en el cambio, el navegador la repite una vez. Por eso
`/api/health` da 503 unos segundos en cada relevo: **desde fuera se vigila `/`**,
no la salud. Variables: las de `.env.local` (`OPENROUTER_API_KEY` y, si están,
`PAGESPEED_API_KEY` y `GITHUB_TOKEN`), sin pasar por pantalla. La memoria de
informes (SQLite) vive en `/data`, un volumen con nombre (`foliodoctor-data`)
que `deploy/desplegar` crea en Coolify la primera vez; sin él se perdería en
cada relevo. En local, en `./.data` (`FOLIO_DATA_DIR` lo cambia).

- **Memoria:** 1 GB como mucho para el contenedor. Como mucho, dos navegadores
  a la vez (`src/lib/browserSlots.ts`); los demás análisis esperan turno hasta
  90 s y, si no llega, la parte del navegador sale «sin comprobar».
- **Medido en local el 01-12:** un análisis completo de alvarosolis.dev tarda
  23 s (22 enlaces, 4 botones, capturas y consola), y el contenedor se queda
  en 150 MB. La imagen ocupa 904 MB.
- **Vercel, borrado el 08-12-2026** tras una semana del VPS sin sustos. La
  vuelta atrás es la versión anterior, que se queda en el VPS.

Si el navegador no arranca, las pruebas de interacción salen «sin comprobar» y
la nota de la web no resta lo que no se miró. Si PageSpeed no responde,
Lighthouse sale «sin medir».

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

## Licencia y cómo participar

El código es abierto: **GNU AGPL-3.0 o posterior** (`LICENSE`), con un término de
atribución (`NOTICE.md`). En resumen:

- Se puede usar, estudiar, copiar y modificar.
- Un *fork* que se publique o se ofrezca como web tiene que **publicar su código** con la
  misma licencia y mantener visible **«Basado en FolioDoctor, de Álvaro Solís»** con
  enlace a este repositorio, en la interfaz y en su README.
- **Los datos no van con la AGPL**: los de Manfred son CC BY-NC 4.0 (sin uso
  comercial), los de Stack Overflow ODbL y los del INE CC BY 4.0
  (`src/data/market/LICENCIAS.md`).

Para proponer cambios: `CONTRIBUTING.md`. Fallos e ideas, en las *issues* del repositorio.

Ideas del buzón de Jarvis (reels y notas de Álvaro para aplicar al implementar): [docs/ideas-del-buzon.md](docs/ideas-del-buzon.md)
