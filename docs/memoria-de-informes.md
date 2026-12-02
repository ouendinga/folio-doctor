# Recordar informes sin gastar de más

Análisis del 01-12-2026, a petición de Álvaro: «no quiero evaluar una página si ya
está evaluada, por mí o por otra persona», «puede que la haya mejorado en el mismo
día», «así podemos ver si ha mejorado o no», «sin reventar la capacidad».
Estado: **implementado el 01-12-2026, en producción desde el 02-12-2026** (62b3ea1). Decidido por Álvaro: informe completo 7 días,
historial de solo números 1 año, se reaprovecha también si lo pide otra persona, «Volver a analizar» una vez
por hora y web, perfil 24 h. Dónde está cada cosa: `AGENTS.md`, «Memoria de informes». Cambios sobre lo
propuesto: la huella NO usa ETag ni Last-Modified (GitHub Pages los varía por nodo y daba falsos cambios),
ignora cuentas atrás y relojes, y en webs que se pintan con JavaScript usa el HTML sin pintar; el perfil
completo se guarda 24 h (no 7 días), porque es lo que se reaprovecha.

## 1. Qué cuesta un análisis

Medido el 01-12 con los 10 portfolios de prueba en producción.

| Parte | Qué gasta | Cuánto | Lo escaso |
|---|---|---|---|
| Web | Chromium + PageSpeed + receta de la IA | 15-45 s, ~300 MB de RAM por navegador, 1 llamada a PageSpeed (cupo 25.000/día con clave), ~0,004 $ de IA | **Turnos de navegador (2 a la vez) y tiempo de quien espera** |
| Perfil | HTML + API de GitHub + extracción de la IA | 1-5 s, ~0,002 $ de IA, 3-6 llamadas a GitHub | **GitHub: 60 llamadas/hora por IP sin token** |
| Mercado, salario, ficha | Nada: se calcula en el navegador con datos fijos | 0 | — |

El dinero es poco (menos de 1 céntimo por análisis). Lo que se agota son los turnos
de navegador, el cupo de GitHub y la paciencia. Reaprovechar ahorra sobre todo eso.

## 2. Cuándo un informe sigue valiendo

La pregunta no es «¿se analizó antes?» sino «¿ha cambiado la página desde entonces?».
Leer el HTML cuesta menos de un segundo y no gasta turno de navegador, así que
**primero se mira si cambió y solo entonces se analiza**.

- **Huella de la página**: un hash del texto visible normalizado, de los enlaces y de
  las URL de sus scripts y estilos. Al publicar una versión nueva, los nombres de los
  ficheros de un build (`app-3f9a….js`) cambian, así que también se detecta en webs
  que se pintan con JavaScript. Si el servidor da `ETag` o `Last-Modified`, se usa
  además.
- **Misma huella** → se enseña el informe guardado, sin gastar nada.
- **Huella distinta** → análisis nuevo. Cubre el caso de «la ha mejorado hoy mismo».
- **Aunque la huella no cambie**, hay cosas que caducan solas:

| Parte | Vale mientras | Por qué |
|---|---|---|
| Lighthouse | la huella no cambie, **7 días como mucho** | El rendimiento varía con el servidor y con la red aunque la página sea igual |
| Enlaces rotos | 7 días | Un enlace externo se rompe sin que la página cambie |
| Receta de la IA | igual que la web | Se escribe a partir de lo anterior |
| Lectura del perfil por la IA | mientras el texto no cambie | El mismo texto da lo mismo |
| GitHub | **24 horas** | Los repos cambian por su lado |

- **«Volver a analizar»**: siempre se permite si la huella cambió. Si no cambió, una
  vez por hora y por web, para que nadie fuerce análisis en bucle.

## 3. Lo que ve quien analiza

Ve el informe completo, igual que si fuera nuevo, analice su web o la de otra persona.
Solo cambia una línea arriba:

> Análisis del 01-12 a las 16:43 · la página no ha cambiado desde entonces · Volver a analizar

Y si hay análisis anteriores con otra huella, aparece la **evolución**:

> Desde el 12-11: web 65 → 80 · perfil 72 → 91 · enlaces rotos 3 → 0

## 4. Qué se guarda, cuánto tiempo y la privacidad

Hoy la política de privacidad dice que el informe **no se guarda**. Guardar informes de
una URL es guardar datos de una persona identificable (nombre, ciudad, rol, años), aunque
sean públicos en su web. Hay que cambiar el texto **antes** de guardar nada, y cumplir
lo que diga, con una prueba por cada frase.

Propuesta, de menos a más dato:

| Qué | Contenido | Cuánto tiempo |
|---|---|---|
| **Historial** | URL, fecha, huella y **solo números**: notas, Lighthouse, número de enlaces rotos y de botones pequeños, comprobaciones en ok/warn/fail. **Sin** nombre, ciudad, años ni texto | 1 año |
| **Último informe completo** | El JSON de hoy (~125 KB con capturas), para reaprovecharlo | **7 días**. Después solo queda el historial |
| **Huella** | Hash | Lo que dure el historial |

- **Base legal**: interés legítimo (no repetir trabajo y enseñar la evolución), datos que la
  propia persona publica y retención corta.
- **Derecho a borrar**: un correo de contacto. Más adelante, borrado automático si la
  persona demuestra que la web es suya, por ejemplo con un fichero o una etiqueta `meta`.
- **Dónde**: SQLite integrado en Node (`node:sqlite`, comprobado en Node 22: sin
  dependencias nuevas), en un volumen persistente del contenedor (`/data`). Dos
  contenedores a la vez durante el relevo no son problema, porque SQLite en modo WAL
  admite varios procesos.
- **Espacio**: 1.000 webs × 125 KB × 7 días ≈ 125 MB. El historial, unos KB. Cabe de
  sobra en los 27 GB libres.

## 5. LinkedIn y otros perfiles

- **LinkedIn no se lee**. Pide sesión, sus condiciones prohíben el *scraping* y la cuenta
  de prueba se bloquearía. Si alguien pega `linkedin.com/in/…`, se le dice que ponga su
  web. Si se quiere más adelante: que la persona **suba el PDF que exporta LinkedIn**.
  Es dato suyo, entregado por ella; se procesa en el momento y no se guarda.
- **`github.com/<usuario>`** no es un portfolio: se le explica que el GitHub ya se lee
  aparte y que ponga su web. Las páginas `*.github.io` sí son portfolios.
- **Otras redes** (X, Instagram, Behance…): igual que LinkedIn por ahora.

## 6. Cómo encaja con el contador y el filtro de «¿es un portfolio?»

- **Filtro**: va antes que todo. Lee el HTML una vez, decide si es un portfolio y calcula
  la huella con esa misma lectura. Si no es un portfolio, se guarda solo ese veredicto
  (24 h), para no volver a leerlo en cada intento.
- **Contador de la portada**: sale gratis del historial (`count(distinct url)`). Ni
  fichero aparte ni contador que se pierda en un despliegue.

## 7. Orden propuesto

1. El filtro de «¿es un portfolio?», con su huella (sin guardar nada todavía).
2. El volumen persistente en Coolify y SQLite. Antes, cambiar el texto de privacidad.
3. Reaprovechar el último informe si la huella no cambió, y «Volver a analizar» con límite.
4. Historial, evolución en el informe y contador en la portada.

## 8. Lo que tenía que decidir Álvaro (decidido el 01-12-2026: sí a las tres)

- Si vale la retención propuesta: **informe completo 7 días** e **historial de solo
  números 1 año**.
- Si se reaprovecha también cuando analiza **otra persona**. La propuesta dice que sí: la
  web es pública y el informe sería el mismo.
- El límite de «Volver a analizar» sin cambios: **una vez por hora y web**.
