# Apartado de accesibilidad, llamando a Constia

**Estado: APUNTADO, sin construir.** Decidido el 2026-08-28: primero Constia
bien, luego esto.

## Por qué encaja tan bien

FolioDoctor **ya levanta Chromium y recorre el sitio**. La parte cara de un
análisis de accesibilidad —abrir un navegador de verdad y esperar a que la página
pinte— ya está pagada aquí. Añadir el apartado es enchufar un módulo al recorrido
que ya se hace, no construir un producto nuevo.

Y encaja con la metáfora de la casa: el informe médico ya separa lo que hay que
operar hoy de lo que puede esperar. La accesibilidad es otra dolencia de la misma
revisión.

## Cómo se conecta

`@constia/scanner` (en `~/projects/constia/packages/scanner`) expone lo necesario:

- `scan(urls)` → hallazgos con su criterio WCAG, impacto y elementos afectados.
- `annotateAndShoot(page, findings, { path })` → **la captura con los fallos
  marcados en rojo y numerados**, que es lo que hace que un informe se entienda
  sin saber CSS.
- `computeCoverage()` / `coverageStatement()` → la declaración de alcance.

Como FolioDoctor ya tiene la `page` de Playwright abierta, lo natural es llamar a
`annotateAndShoot` sobre esa misma página en vez de volver a cargarla.

## La regla que NO se puede romper aquí

`constia/docs/legal.md` §3 aplica igual dentro de FolioDoctor: el apartado
**no puede decir «accesible» ni «cumple»**. Dice qué se ha encontrado y qué no se
ha podido evaluar, con la tabla de cobertura dentro. Un portafolio que sale
«verde» en accesibilidad porque un escáner automático no vio nada es exactamente
la mentira por la que multaron a accessiBe con 1 M$.

## Por qué también interesa al negocio

`foliodoctor.alvarosolis.dev` **ya está público y recibe visitas**. Es el primer
canal de distribución real de Constia: quien pasa su portafolio y ve tres fallos
marcados en rojo es, literalmente, el perfil que después mira la herramienta que
los encontró. Ver `~/projects/estudios/descubrimiento-como-te-encuentran.md` §6:
la herramienta ES la distribución.

**Pendiente de decidir cuando se construya:** si el apartado se marca visiblemente
como «con tecnología de Constia» (canal, pero desvía atención del portafolio) o si
va silencioso y solo el informe lo menciona al pie.
