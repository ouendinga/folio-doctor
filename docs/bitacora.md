# Bitácora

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
