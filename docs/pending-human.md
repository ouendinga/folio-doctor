# Lo que le toca a Álvaro

Lo que Claude no puede hacer solo: claves, paneles y decisiones de producto.

## Perfil y mercado (rama `perfil-y-mercado`, 30-11-2026)

- [x] **Dar el sí para subir a producción.** Dado el 30-11; desplegado ese día.
- [ ] **Clave de PageSpeed** (`PAGESPEED_API_KEY` en Vercel). Sin ella Google
  responde 429 a menudo (medido el 30-11 en local). Antes eso se tapaba con
  notas inventadas (96/98/95/100); ahora sale «sin medir», que es la verdad,
  pero el informe de la web queda cojo. Se crea gratis en Google Cloud →
  APIs → PageSpeed Insights API → Credenciales, restringida a esa API.
- [ ] **Token de GitHub de solo lectura** (`GITHUB_TOKEN` en Vercel).
  Fine-grained, «Public repositories (read-only)», sin permisos. Sin token, la
  API deja 60 consultas por hora **por IP**, y en Vercel las IP se comparten:
  si se agota, la parte de GitHub sale «sin comprobar» (no castiga el perfil).
- [x] **Decisión: FolioDoctor sigue sin uso comercial.** Confirmado por Álvaro
  el 01-12-2026: «no tiene uso comercial lo que estamos haciendo». Los datos de mercado
  son de Manfred con licencia CC BY-NC 4.0: se pueden usar citando y **sin
  fines comerciales**. Si algún día se cobra, hay que quitar esos datos o
  pedirle licencia a Manfred. Está escrito en el aviso legal.

## Dónde corre el análisis de la web (01-12-2026)

- [ ] **Decidir: VPS propio o web sin navegador.** En Vercel, Playwright no
  arranca (`Cannot find module …/playwright-core/browsers.json`, visto en los
  logs el 30-11): las pruebas de enlaces, botones, consola y capturas salen
  «sin comprobar». Antes eso se tapaba con un informe inventado. Dos salidas:
  1. Llevar FolioDoctor al VPS con Coolify (la norma de la casa: «todo en el
     VPS propio»), con Chromium dentro del contenedor. Cambia el DNS de
     `foliodoctor.alvarosolis.dev`.
  2. Seguir en Vercel y sacar lo del navegador de PageSpeed (captura, errores
     de consola, tamaño de los objetivos táctiles) + comprobar enlaces sin
     navegador. Necesita la clave de PageSpeed sí o sí.
  El perfil ya no depende de esto: se lee como HTML y funciona en Vercel.

## Ya apuntado de antes

- [ ] Tarjeta social (`og:image`) para compartir la web: no tiene.
