# Bitácora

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
