# Lo que le toca a Álvaro

Lo que Claude no puede hacer solo: claves, paneles y decisiones de producto.

## Perfil y mercado (rama `perfil-y-mercado`, 30-11-2026)

- [ ] **Dar el sí para subir a producción.** La rama está lista y verde en local
  (unidad, lint, tipos, build, e2e en 360 px y escritorio). Producción es
  Vercel conectado a `main`: fusionar = desplegar.
- [ ] **Clave de PageSpeed** (`PAGESPEED_API_KEY` en Vercel). Sin ella Google
  responde 429 a menudo (medido el 30-11 en local). Antes eso se tapaba con
  notas inventadas (96/98/95/100); ahora sale «sin medir», que es la verdad,
  pero el informe de la web queda cojo. Se crea gratis en Google Cloud →
  APIs → PageSpeed Insights API → Credenciales, restringida a esa API.
- [ ] **Token de GitHub de solo lectura** (`GITHUB_TOKEN` en Vercel).
  Fine-grained, «Public repositories (read-only)», sin permisos. Sin token, la
  API deja 60 consultas por hora **por IP**, y en Vercel las IP se comparten:
  si se agota, la parte de GitHub sale «sin comprobar» (no castiga el perfil).
- [ ] **Decisión: FolioDoctor sigue sin uso comercial.** Los datos de mercado
  son de Manfred con licencia CC BY-NC 4.0: se pueden usar citando y **sin
  fines comerciales**. Si algún día se cobra, hay que quitar esos datos o
  pedirle licencia a Manfred. Está escrito en el aviso legal.

## Ya apuntado de antes

- [ ] Tarjeta social (`og:image`) para compartir la web: no tiene.
