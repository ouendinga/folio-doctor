# Bitácora

## 2026-12-24 — Publicado (autohacking, con su sí)

- 6a81ecb (F1 + cabeceras de F2) con `deploy/desplegar`: CI en verde, salud y páginas 200.
- En Chromium contra producción a 360 px: llega la CSP y no hay ninguna violación.

## 2026-12-24 · Autohacking F2: CSP, nosniff y Referrer-Policy

- custos F2 (hallazgo 2) vio la web sin CSP, sin `X-Content-Type-Options` y sin `Referrer-Policy`. Ahora las pone
  `next.config.ts` para todas las rutas, junto al HSTS que ya iba. La CSP solo deja pasar lo de nuestro origen: las
  capturas del informe como `data:` y las descargas como `blob:`. Bloquea plugins, marcos ajenos y cambios de `base`.
  Lleva `'unsafe-inline'` en los scripts porque Next hidrata con scripts en línea. `'unsafe-eval'` solo va en
  desarrollo.
- Pruebas: `tests/cabeceras.test.ts`, en rojo antes del cambio. El e2e ya falla si la CSP bloquea algo: Chrome lo avisa
  por consola y se comprobó que lo detecta. `CHROMIUM_PATH` sirve para usar un Chromium ya instalado. 103 pruebas y
  13 e2e en verde contra `next build` + `next start`.
- **Sin publicar:** va junto a Next 16.4.6, con `deploy/desplegar` cuando Álvaro dé el sí.

## 2026-12-23 · Autohacking F1: Next 16.2.9 → 16.4.6

- El barrido de dependencias (`custos/docs/hallazgos/f1-dependencias-y-codigo.md`) dio críticas de ejecución remota
  en Next (optimizador de imágenes, `use cache`). `next` a 16.4.6 (más de 7 días, pasado por `auditar-dep`; arrastra
  `sharp` 0.35.6) y `overrides` fijos de `source-map-js` 1.2.4 y `baseline-browser-mapping` 2.11.44.
- `npm audit --omit=dev`: **0**. Lint, pruebas y `next build` en verde.
- **Sin publicar:** es pública en el VPS; `deploy/desplegar` con el sí de Álvaro.

## 2026-12-08 · Vercel borrado y portada sin scroll de sobra

- **Vercel**: lo borró Álvaro. Comprobado: no está en la lista de proyectos, `folio-doctor.vercel.app` da 404
  y el dominio sigue en el VPS (200). Fuera `--volver-a-vercel` de `deploy/desplegar` (y el CNAME de Vercel);
  el paso «si el DNS no apunta al VPS, probar en sslip.io y cambiarlo» se queda. Fuera `public/vercel.svg`
  (de la plantilla, sin uso) y el `.vercel/` local.
- **Portada**: la página medía 1004 px en cualquier ventana, con 176 px vacíos entre los pasos y el pie
  (margen del bloque, relleno de `main` y margen del pie sumados). A 1811×955 hacía 49 px de scroll para
  nada. Ahora cabecera, contenido y pie van en columna a todo el alto (`100dvh`), el pie queda al fondo y la
  portada se centra en el hueco. Sin scroll a 1811×955, 1920×960 y 1280×900; en portátil pequeño y móvil el
  pie va justo después de los pasos. Lo vigila el e2e («portada sin hueco ni scroll de sobra»).

## 2026-12-07 · Banco de pruebas con webs reales: filtro, lectura y datos

- **`scripts/probar-portfolios.mts`**: pasa una lista de webs por el mismo camino que la app (filtro →
  lectura → perfil con GitHub y la IA) y lo compara con la página pintada en un Chromium de verdad (enlaces
  a GitHub y LinkedIn que ve una persona). Dos rondas: 76 webs (portfolios de la lista de emmabostian,
  SPAs, diseñadores, Linktree, documentación, administraciones, agencias, dominios aparcados, 404, PDF…)
  y 56 tras los arreglos.
- **Se colaban y ya no**: documentación técnica (por rótulos y por dirección `docs.`/`/docs`), webs de
  administraciones, agencias, dominios aparcados, webs «en construcción», `example.com` y documentos de
  Google. `sites.google.com` ya se lee (antes caía con los buscadores).
- **Webs que no se pueden leer**: antes pasaban el filtro con 0 caracteres. Ahora 404/410, 401/403/429,
  5xx, PDF, «no es una página», dominio inexistente y sin respuesta tienen cada uno su mensaje, sin gastar
  análisis. `ftp://` y `file://` se rechazan («solo http o https»).
- **SPAs** (se pintan con JavaScript): el navegador espera a que haya texto, baja hasta el final y recoge
  también `aria-label`. Se queda con la lectura del navegador si trae más texto o más enlaces. Encuentra el
  GitHub y el LinkedIn que antes se perdían (stiven, lucasguell, dhiraj, jatin, rajxryan).
- **Perfiles declarados**: `sameAs` de JSON-LD y `<link rel="me">` cuentan como enlaces.
- **Cortes de red del equipo** (`ERR_NETWORK_CHANGED`): el navegador reintenta hasta 3 veces.
- Experiencia 0 años → «menos de 1 año».
- **Interfaz a 390 px** (servidor local): 13 casos. Los que pasan dan informe; los rechazos salen con su
  motivo en 1-3 s. El GitHub escrito a mano (`@midudev` o la URL de un repo) se usa aunque la web no lo enlace.
- **Quedan**: pentagram (estudio de diseño) pasa como portfolio; jacekjeznach.com (WebGL casi sin texto y
  cadena TLS incompleta) se lee mal; midu.dev sale como «midudev» porque así firma la web.

## 2026-12-02 · Tarjeta social desplegada y el despliegue exige la CI en verde

- **Tarjeta social en producción** (5ac19d0): `og:image` absoluta, y la imagen se sirve (200, PNG de 191 KB)
  a quien la pide como Meta (`facebookexternalhit`). La memoria sobrevivió al relevo: el contador sigue en 1.
- **El túnel a Coolify nunca se abría solo**: `ClearAllForwardings=yes` borra también el `-L` del propio
  comando. Funcionaba porque otra sesión ssh tenía el 8000; sin ella, «No llego a Coolify». Ahora la
  redirección se añade por el socket de control (`-O forward`). Ningún otro script de `~/projects` lo tenía.
- **Poda por etiqueta**: se quedan la versión desplegada y la que corría antes. Antes se quedaban «las dos
  últimas compiladas», y una compilada sin desplegar (04a194e) desplazó a la anterior buena. Borrada; disco 67 %.
- **CI → CD**: `deploy/desplegar` mira en GitHub la CI de ese commit; espera si está en marcha y se para si
  falló. Probado: 04a194e (verde) pasa y 67b907c (rojo) se para.
- El token de GitHub queda para cuando el cupo sin token se quede corto (Álvaro, 02-12).
- **Decidido por Álvaro (02-12): se sigue desplegando con su sí** tras la CI en verde, como dorsal, escapadas y
  meteo. Descartados el despliegue automático al subir a main y el botón en GitHub (claves del VPS en GitHub).

## 2026-12-02 · Tarjeta social y token de GitHub preparado

- **Tarjeta social**: no tenía; al compartir el enlace salía el dominio pelado. `scripts/tarjeta-social.mjs`
  monta la tarjeta con el CSS compilado, la fuente Outfit y los iconos de la propia web y la captura a
  1200×630 (falla si la fuente no carga). Next.js pone `og:image` y `twitter:image` con URL absoluta
  (`metadataBase`), 1200×630 y texto alternativo. Sin datos de nadie: las notas 74 y 91 son de ejemplo.
- **Token de GitHub**: `~/projects/bin/clave-foliodoctor github` (lo ejecuta Álvaro). Comprueba que el token es
  de `ouendinga` y que da 5.000 consultas/h, y guarda la caducidad que dice GitHub. Probado con uno falso:
  lo rechaza (401) sin tocar nada.
- **Si el token caduca**, `github.ts` deja de mandarlo, sigue con el cupo sin token y lo dice en el log, en vez
  de dar el perfil de GitHub por fallido en todos los análisis.

## 2026-12-02 · Desplegada la memoria de informes (62b3ea1)

Con el sí de Álvaro («súbelo»). `deploy/desplegar` creó el volumen `foliodoctor-data` → `/data` en Coolify
y el relevo fue sin corte. Comprobado en producción, no solo con códigos 200:

- Contenedor nuevo con el volumen montado; log «Memoria de informes abierta en /data»; `foliodoctor.db` en WAL.
- `alvarosolis.dev`: 1.ª vez 19,7 s (Lighthouse 99, con la clave de PageSpeed); 2.ª **0,5 s**, `reused: true`.
- En el navegador (390 px): la portada dice «1 portfolio analizado»; el informe enseña «Análisis del 02-12 a
  las 09:24 · la página no ha cambiado desde entonces» y «Volver a analizar» disponible a las 10:24;
  `amazon.es` se rechaza con «Parece una tienda…» sin lanzar análisis.
- Durante el relevo, `/api/stats` dio 404 unos segundos (lo contestaba aún el contenedor viejo); es esperable.
- VPS: disco 65 % (26 GB libres), RAM disponible 4,6 GB.
- GitHub ya reconoce la licencia como AGPL-3.0.

## 2026-12-01 · Memoria de informes, filtro «¿es un portfolio?» y contador

Hecho según `docs/memoria-de-informes.md` (decidido por Álvaro: informe 7 días, historial de
números 1 año, también si lo pide otra persona, «Volver a analizar» 1 vez por hora y web, perfil 24 h).

- **Filtro** (`portfolioCheck.ts`, por reglas, rechaza solo si lo en contra pesa ≥ 4 y supera a lo a favor
  por 2): `scripts/probar-filtro.mts` con webs reales, **10/10 portfolios pasan y 8/8 no portfolios se
  rechazan** (Google, Amazon y Wikipedia por la dirección; elpais.com, stripe.com y getmanfred.com por el
  contenido; GitHub y LinkedIn por plataforma). La primera pasada dio 12/18: Stripe y Manfred pasaban
  (faltaba mirar la navegación de empresa y el «nosotros»), El País también (faltaban los enlaces con fecha).
- **Huella** (`fingerprint.ts`): medida leyendo dos veces cada uno de los 10 portfolios. Sin ajustes salían
  2 de 10 «cambiados» sin haber cambiado: **midu.dev** (cuenta atrás de una oferta, «Termina en 0d 06h 10m»)
  y **stiven-triana-dev.github.io** (animación que escribe el texto letra a letra, y GitHub Pages da
  ETag y Last-Modified distintos según el nodo). Arreglo: se ignoran cuentas atrás y relojes, en webs
  pintadas con JavaScript se usa el HTML sin pintar más los ficheros del build, y **no se usan ETag ni
  Last-Modified** (se salta lo decidido; con ellos la misma página salía distinta). Resultado: 10/10 estables.
- **Memoria** (`store.ts`, `memory.ts`, `memoryPolicy.ts`): SQLite con `node:sqlite` en `FOLIO_DATA_DIR`
  (`./.data` en local, `/data` en Docker), modo WAL, purga al arrancar y cada hora, sin base la app sigue.
  Un informe a medias (sin navegador, sin PageSpeed, perfil sin modelo o con GitHub limitado) no se recuerda.
- **Rutas**: `POST /api/check` (lee, filtra, huella, ¿guardado?), `GET /api/stats` (`max-age=60`),
  `/api/audit` y `/api/profile` aplican el filtro (422) y reaprovechan la lectura de `/api/check` (2 min).
- **Privacidad**: `/privacidad` ya no dice que el informe no se guarda; dice qué, cuánto, para qué, base
  legal (6.1.f) y borrado por correo. La prueba lee los plazos del texto y los compara con las constantes.
- **Despliegue preparado, no ejecutado**: `Dockerfile` (`FOLIO_DATA_DIR=/data`, `chown node`) y
  `deploy/desplegar` (volumen `foliodoctor-data` en Coolify, y falla si no queda montado).
- **Medido**: `npm test` 91/91, lint y typecheck limpios, build ok, e2e 8/8 (los 4 de antes + no es un
  portfolio + informe reaprovechado en 2 anchos + «Volver a analizar»). Punta a punta en local con webs
  reales: `alvarosolis.dev` la 1.ª vez 26,3 s (navegador, PageSpeed, IA); la 2.ª **0,3 s** con la misma id de
  informe y **una sola línea «Iniciando auditoría» en el registro** (sin segundo navegador); el contador
  pasó de 0 a 1; `amazon.es` da 422 en `/api/audit` y `/api/profile` y la portada lo explica sin lanzar nada.
- **Sin comprobar**: el despliegue y el volumen de Coolify (no se ejecutó), el comportamiento con dos
  contenedores escribiendo a la vez (solo se probó con dos conexiones al mismo fichero) y la imagen Docker.

## 2026-12-01 · Producción con la versión nueva, y el navegador en el relevo

Desplegado `5d0b105`. Los mismos 10 portfolios en producción: **Lighthouse en
10/10** (antes 0/10; notas de 50 a 94), años en 5/10 (los otros no lo dicen),
la IA respondiendo.

El primer análisis tras el despliegue cayó en el contenedor viejo y salió «sin
navegador» en 3 s. Causa: Playwright cierra sus navegadores al recibir SIGTERM
(`handleSIGTERM`, por defecto), así que el apagado ordenado esperaba a un
análisis que ya no tenía navegador. Reproducido en local (SIGTERM a los 4 s de
un análisis): antes, sin navegador y 0 enlaces; con `handleSIGTERM: false`
(también SIGINT y SIGHUP), termina con 40 enlaces revisados.

## 2026-12-01 · Mercado y Salario sin esperas, y el modelo que nadie vio caer (rama `mercado-sin-esperas`)

**Qué vio Álvaro.** Mercado era un formulario; Salario y la tensión del rol en la
Ficha salían vacíos; la web, sin cifras. «Muy lejos de lo completo que tiene Manfred».

**Qué se midió** (10 portfolios reales en producción: el suyo, midu.dev,
brittanychiang.com, carlosazaustre.es, joshwcomeau.com, cinco júniors de GitHub):
- Lighthouse sin medir en 10/10: PageSpeed da 429 sin clave.
- Años de experiencia deducidos en 0/10. Todo esperaba a la experiencia, así que
  Mercado, Salario y la Ficha se quedaban en blanco para todo el mundo.
- **Causa raíz: OpenRouter respondía 404**: `google/gemini-2.5-flash` ya no
  existe. Sin modelo, ni receta ni lectura del perfil; todo «por reglas», sin
  error visible. En los registros, una línea por análisis que nadie miraba.

**Qué se hizo.**
- Modelo en `src/lib/llm.ts` (`google/gemini-3.5-flash-lite`, mismo precio) y
  `scripts/comprobar-modelo.mjs` en la CI y cada lunes (workflow «Modelo de IA»).
- Años por reglas: «más de 15 años de experiencia», «10+ years of experience» o
  fechas de la sección de experiencia que llegan a hoy, sin contar la formación
  ni las citas de testimonios (midu.dev cita a un alumno con «25 años»). Y la
  validación del modelo exige el número suelto: el «0» de «2015» ya no vale.
- `readMarket` sin rol ni experiencia. Mercado abre con conclusiones (tu rol,
  tu stack, tu ciudad, lo que más te movería), luego todos los roles por
  tensión, tu stack contra lo que se pide, lo que crece y las ciudades; el
  formulario queda plegado en una línea. Salario enseña tu rol en los cuatro
  tramos (cobra, pide, se ofrece) y su evolución 2023-2026 y por tamaño de
  empresa. La experiencia se pide en un toque.
- `~/projects/bin/clave-foliodoctor` para la clave de PageSpeed.

**Resultado en local** con el modelo nuevo: años en 5 de 10 (los otros 5 no lo
dicen en su web), ciudad en 8 de 10 (antes 3), inglés y modalidad donde la web
lo dice. Unidad 49/49, e2e 4/4, sin desborde a 390 px.

## 2026-12-01 · Producción al VPS con Coolify

**Qué.** Álvaro: «sí, súbelo y llévalo al VPS con Coolify». La rama
`flujo-perfil-y-fuentes` pasó a `main` (Vercel la sirvió unas horas) y la web
se muda al VPS con Chromium dentro.

- `Dockerfile`: Next en modo standalone sobre Debian (Playwright solo trae
  Chromium para glibc), con el Chromium sin interfaz de la misma versión de
  Playwright y `curl` para la salud de Coolify. Corre sin root.
- `src/lib/browserSlots.ts`: dos navegadores a la vez como mucho; el resto
  espera turno hasta 90 s. Con el contenedor topado a 1 GB, diez análisis a la
  vez no lo tumban.
- `/api/health` para Coolify y el vigía.
- `deploy/desplegar`: imagen → registro local del VPS → aplicación de Coolify.
  El traslado prueba primero en una dirección de sslip.io con un análisis de
  verdad (tiene que abrir el navegador) y solo entonces cambia el DNS.
- Privacidad corregida: decía que el informe se guardaba en el servidor, y
  desde el 30-11 no se guarda. Ahora nombra a Hetzner como alojamiento y
  cuenta qué anota el registro técnico (la dirección analizada, no la IP; se
  rota a 30 MB y se borra al actualizar).

**El relevo cortaba análisis (medido en producción).** Redesplegando con dos
hilos de análisis en marcha y la salud consultada cada 0,3 s: la salud, 225 de
225 bien, pero un análisis dio 502 y otro 504 a los 30 s. Next, al recibir
SIGTERM, deja de aceptar conexiones mientras Traefik aún reparte entre el
contenedor viejo y el nuevo. Arreglo: apagado propio (`src/lib/lifecycle.ts`,
`NEXT_MANUAL_SIG_HANDLE`), salud cada 2 s con 3 reintentos en Coolify y un
reintento en el cliente. Probado en local: tras `docker stop`, salud 503,
peticiones nuevas 200, el análisis en curso termina y el contenedor sale a los
10,8 s. También: HSTS con preload (Vercel lo ponía solo) y fuera
`X-Powered-By`.

**Medido en producción después del arreglo** (misma prueba, versión
`9784734`): los 14 análisis que estaban en marcha durante el relevo, 14 en 200.
La salud dio 5 respuestas 503: es el contenedor viejo diciendo que se apaga,
que es lo que hace que Traefik lo quite. Por eso **el vigía no debe mirar
`/api/health` desde fuera**, sino `/` (como ya hace).

**Prueba completa desde un navegador real** (alvarosolis.dev, a 390 px): web
con navegador (22 enlaces, 4 botones, capturas), perfil por HTML con IA, nada
se sale de la pantalla. En una de las pasadas el portátil dio
`ERR_NETWORK_CHANGED` a los 2,8 s y el reintento del cliente lo recuperó
solo; el «Failed to fetch» de la primera pasada encaja con lo mismo.

**Por qué.** En Vercel el navegador no arrancaba: enlaces, botones, consola y
capturas salían «sin comprobar». Y la norma de la casa es el VPS propio.

**Medido en local con la imagen (1 GB de tope):** análisis de alvarosolis.dev
en 23 s, navegador sí (22 enlaces, 4 botones, capturas), 150 MB tras el
análisis. PageSpeed sigue dando 429 sin clave.

## 2026-11-30 · Perfil profesional y mercado (rama `perfil-y-mercado`)

**Qué.** El informe pasa de «tu web» a cinco pasos: Web · Perfil · Mercado ·
Salario · Ficha.

- **Perfil**: comprobaciones de la web como carta de presentación (rol al
  entrar, contacto, CV, proyectos, GitHub, experiencia, ubicación) y de GitHub
  (perfil, README, actividad, descripciones, demos, licencias, coherencia con
  la web). La IA propone rol, años, ciudad, inglés y modalidad; solo se acepta
  lo que trae cita literal de la página, y los años los calcula el código.
- **Mercado y salario**: datos del Tech Career Report 2026 de Manfred
  (CC BY-NC 4.0) extraídos a `src/data/market/` con
  `scripts/extraer-manfred.mjs`. Fórmulas propias y a la vista: tensión
  (% ofertas / % talento), mediana agrupada por franjas, percentil
  interpolado. Comprobación de que cuadra: la mediana que sale para un backend
  con 10+ años es 57.700 €, la misma que publica Manfred.
- **Ficha**: web, perfil y tensión del rol, lo que cobra tu casilla y «lo que
  más te suma», con la atribución a Manfred.

**Por qué.** Álvaro: «estaría genial mejorar el foliodoctor que, aparte de web,
te diera una valoración de tu perfil y tu contenido, si tienes proyectos y si
tienes repositorios… inspirarnos fuertemente en el Tech Career Report de
Manfred… y después cuánto cobra tu rol… y que salga la ficha personal».

**Decisiones.**
- Se usan los **datos** de Manfred (licencia que lo permite, citando); **no** su
  código ni su índice de posición, que es método suyo. La lectura en 30 s de
  Manfred se rellena a mano; aquí se rellena sola desde la web y GitHub y se
  puede corregir.
- El salario se calcula en el navegador: no se envía ni se guarda.
- La copia en disco del informe ya no guarda la parte de perfil.
- Arreglado el «aprobado falso» que estaba en AGENTS.md: sin navegador, las
  pruebas salen «sin comprobar»; y si PageSpeed falla ya no se inventan
  96/98/95/100 (se encontró el 30-11: sin clave, PageSpeed da 429).
- Iconos de Lucide en vez de emoji; lint en verde (antes, 16 problemas).

**Cómo se deshace.** La rama no está fusionada. Si ya lo estuviera: revertir
los commits de la rama; los informes antiguos siguen siendo válidos porque
`profile` es opcional.

**Qué queda.** Sin publicar: pendiente de su sí, de la clave de PageSpeed y
del token de GitHub (ver `docs/pending-human.md`). Ideas para después:
segunda fuente salarial (encuesta de Stack Overflow, licencia ODbL) para
contrastar a Manfred; ficha como imagen para compartir.

## 2026-12-01 · El perfil va por su lado y segunda fuente de salarios (rama `flujo-perfil-y-fuentes`)

**Qué.**
- **Dos análisis en paralelo.** `/api/audit` vuelve a ser solo la web; el
  perfil va por `/api/profile`, que lee la página como HTML (sin navegador; si
  es una SPA, prueba con navegador si lo hay), mira GitHub y valida lo que
  propone el modelo. Cada pestaña espera solo a lo suyo; la ficha avisa de lo
  que falta. Medido en local con alvarosolis.dev: el perfil, 3,7 s.
- **Defensa SSRF** (`src/lib/safeUrl.ts`): solo http/https y puertos de web,
  todas las IP públicas, validación en el `lookup` de la propia conexión y
  cada redirección revalidada. Aplicada también al comprobador de enlaces y a
  lo que pide la página dentro del navegador, que antes pedían cualquier cosa.
- **Segunda opinión de salarios**: Stack Overflow Developer Survey 2025, 717
  respuestas desde España (544 con salario), ODbL 1.0. Backend 5-9 años:
  43.000 € (n=17) frente a 45.000 € de Manfred.
- Ya no se guarda copia del informe en disco: en Vercel fallaba (disco de solo
  lectura) y nadie la leía.

**Por qué.** Álvaro, 01-12: «molaría que lo analizara a la vez que analiza la
web, como hasta ahora, [en] otra sección más que tarde o vaya un flujo aparte»,
y «molaría sacar más datos aparte de Manfred». Y en producción el perfil salía
vacío: dependía del texto del navegador, que en Vercel no arranca.

**Hallazgo.** Producción (Vercel) no puede abrir el navegador ni, sin clave,
consultar PageSpeed: el análisis de la web lleva tiempo sin poder hacerse allí, y
hasta el 30-11 se rellenaba con cifras inventadas. Decisión pendiente en
`docs/pending-human.md`.

**Cómo se deshace.** Rama sin fusionar. Si se fusiona y hay que volver:
revertir sus commits; el cliente y las dos rutas van en el mismo despliegue.

- **Referencia oficial**: INE, Encuesta de Estructura Salarial 2022 (tabla
  36830, CC BY 4.0): profesionales TIC, mediana 41.846 € (P10 25.979 – P90
  67.741), total ocupaciones 22.383 €. Eurostat SES 2022 (`earn_ses22_49`):
  España 45.646 € frente a UE-27 57.522 € (−21 %, puesto 16 de 34), con la
  salvedad de que Eurostat no publica el grupo TIC y se usa «profesionales del
  sector de información y comunicaciones».

**Qué queda.** Ofertas en vivo (Adzuna, necesita clave) y lenguajes de GitHub
en España (Innovation Graph), sin empezar: el intento se cortó por cuota.
