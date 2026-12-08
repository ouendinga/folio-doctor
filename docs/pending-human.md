# Lo que le toca a Álvaro

Lo que Claude no puede hacer solo: claves, paneles y decisiones de producto.

## Perfil y mercado (rama `perfil-y-mercado`, 30-11-2026)

- [x] **Dar el sí para subir a producción.** Dado el 30-11; desplegado ese día.
- [x] **Clave de PageSpeed: `~/projects/bin/clave-foliodoctor`** (puesta el 01-12; el 02-12 Lighthouse da 99 en producción) (01-12: 10 de 10 portfolios salieron sin cifras de
  Lighthouse). El script la pide sin eco, la prueba, la guarda en services.md y `.env.local` y despliega.
  Antes: (`PAGESPEED_API_KEY` en `.env.local`; `deploy/desplegar` la sube a Coolify). Sin ella Google
  responde 429 a menudo (medido el 30-11 en local). Antes eso se tapaba con
  notas inventadas (96/98/95/100); ahora sale «sin medir», que es la verdad,
  pero el informe de la web queda cojo. Se crea gratis en Google Cloud →
  APIs → PageSpeed Insights API → Credenciales, restringida a esa API.
- [ ] **Token de GitHub de solo lectura** (aplazado el 02-12: solo si el cupo sin token se queda corto): `~/projects/bin/clave-foliodoctor github` (lo pide sin eco, comprueba que es
  de `ouendinga` y que da 5.000/h, apunta la caducidad que dice GitHub, lo guarda y despliega).
  Fine-grained, «Public repositories», sin ningún permiso. Si caduca, la app sigue sin token y lo dice en el log. Sin token, la
  API deja 60 consultas por hora **por IP** (la del VPS la comparten todas sus apps):
  si se agota, la parte de GitHub sale «sin comprobar» (no castiga el perfil).
- [x] **Decisión: FolioDoctor sigue sin uso comercial.** Confirmado por Álvaro
  el 01-12-2026: «no tiene uso comercial lo que estamos haciendo». Los datos de mercado
  son de Manfred con licencia CC BY-NC 4.0: se pueden usar citando y **sin
  fines comerciales**. Si algún día se cobra, hay que quitar esos datos o
  pedirle licencia a Manfred. Está escrito en el aviso legal.

## Dónde corre el análisis de la web (01-12-2026)

- [x] **Decidido: al VPS con Coolify.** Álvaro, 01-12-2026: «súbelo y llévalo
  al VPS con Coolify». Hecho ese día con `deploy/desplegar` (bitácora).
- [x] **Quitar FolioDoctor de Vercel**: lo borró Álvaro el 08-12-2026. Comprobado
  ese día: no está en la lista de proyectos, `folio-doctor.vercel.app` da 404 y
  el dominio sigue en el VPS. Quitado `--volver-a-vercel` de `deploy/desplegar`.

## Ya apuntado de antes

- [x] Tarjeta social (`og:image`): hecha y desplegada el 02-12 (`scripts/tarjeta-social.mjs`).
