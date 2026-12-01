/**
 * Textos legales de foliodoctor.alvarosolis.dev.
 *
 * Se sirven como texto plano desde /aviso-legal y /privacidad en vez de como
 * página HTML: el comprobador `~/projects/bin/revisar-publicacion` descarta
 * cualquier cuerpo que empiece por un doctype, porque una SPA devuelve su index
 * para cualquier ruta y eso daba falsos positivos. Un robot lo lee mejor y el
 * navegador lo pinta igual.
 *
 * 🔴 Aquí NO va el DNI ni el NIF. Nombre y correo, nada más: sin actividad
 * económica, el RGPD art. 13 solo pide identidad y un canal de contacto.
 */

export const CONTACTO = 'hola@alvarosolis.dev';

export const AVISO_LEGAL = `# Aviso legal

## Responsable

Este sitio lo publica **Álvaro Solís Pascual** a título personal.

Contacto: ${CONTACTO}

Este sitio no realiza actividad económica: no hay cobros, suscripciones,
publicidad ni enlaces de afiliación. Si eso cambia, este aviso se actualiza antes.

## Condiciones de uso

El contenido se ofrece tal cual, para informar. Se procura que esté correcto y al
día, pero no se garantiza que lo esté en todo momento, y usarlo es decisión de
quien lo usa.

Esto vale también para el informe: FolioDoctor abre la dirección que le pides,
mide lo que puede medir y redacta un diagnóstico con ayuda de un modelo de
lenguaje. Es una opinión automática y orientativa, no una auditoría certificada,
y puede equivocarse. Las decisiones sobre la web analizada las toma quien la mantiene.

Analiza solo páginas **propias o públicas** y que parezca bien abrir con una
herramienta automática. No la uses para recorrer webs ajenas de forma masiva, ni
contra páginas detrás de una contraseña, ni para nada que no harías tú a mano con
el navegador abierto.

No se permite reproducir el contenido de forma masiva ni automatizada, ni usarlo
para entrenar sistemas de inteligencia artificial. Los lectores automáticos que
tienen permiso están declarados en /robots.txt, y ese fichero es parte de estas
condiciones.

Citar con enlace a la fuente sí está permitido, y se agradece.

## Propiedad intelectual

© Álvaro Solís Pascual. Todos los derechos reservados sobre el contenido, el
diseño y el código de este sitio, salvo donde se indique otra licencia.

Los datos de mercado son del **Tech Career Report 2026 de Manfred**
(https://www.getmanfred.com/tech-career-report), con licencia **CC BY-NC 4.0**
(https://creativecommons.org/licenses/by-nc/4.0/deed.es). FolioDoctor los
selecciona y los cruza sin cambiar las cifras; la tensión, la mediana por
franjas y el percentil son cálculos propios. Por esa licencia, FolioDoctor no
puede tener uso comercial mientras use esos datos.

Como segunda opinión se usa la **Stack Overflow Developer Survey 2025**
(https://survey.stackoverflow.co/2025/), solo las respuestas desde España, bajo
la **Open Database License (ODbL) 1.0**
(https://opendatacommons.org/licenses/odbl/1-0/). Los agregados que publica
FolioDoctor son una base de datos derivada y se ofrecen bajo la misma licencia
(ver en el repositorio «src/data/market/LICENCIAS.md»).

Como referencia oficial: elaboración propia con datos extraídos del sitio web del
INE (www.ine.es), Encuesta de Estructura Salarial 2022, con licencia CC BY 4.0
(https://www.ine.es/dyngs/AYU/index.htm?cid=125), y datos de Eurostat (Structure
of Earnings Survey 2022, reutilización autorizada citando la fuente:
https://ec.europa.eu/eurostat/web/main/help/copyright-notice). Ni el INE ni
Eurostat patrocinan ni respaldan este uso.

Los iconos son de Lucide (licencia ISC).

Las marcas, nombres y logotipos de terceros que aparezcan pertenecen a sus
titulares y se usan solo para identificarlos.

## Enlaces a otros sitios

Si hay enlaces a sitios de terceros, es para dar contexto. No se controla su
contenido y no se responde de él.

## Legislación aplicable

Se aplica la legislación española.
`;

export const PRIVACIDAD = `# Política de privacidad

## Quién responde de tus datos

**Álvaro Solís Pascual**, a título personal.
Contacto: ${CONTACTO}

## Qué se recoge, y solo esto

**De ti como visitante, nada.** Esta web no tiene registro, ni cuenta, ni formulario de
contacto, ni cookies, ni analítica. No se te pide el nombre ni el correo y no se
guarda nada en tu navegador.

Lo que escribes es **la dirección de la web que quieres analizar** y, si
quieres, **un usuario de GitHub**. Con eso, y solo mientras dura el análisis,
pasan cuatro cosas:

1. El servidor **abre esa página** en un navegador automatizado (Playwright con
   Chromium), recorre sus enlaces, mide sus botones y le hace dos capturas de
   pantalla.
2. Se consulta la **API PageSpeed Insights de Google** con esa dirección, para
   las puntuaciones de Lighthouse.
3. Se consulta la **API pública de GitHub** con el usuario que escribas o que
   esté enlazado en la página: perfil y repositorios públicos (nombre, bio,
   ubicación, descripciones, lenguajes, si tienen README, licencia o demo). Son
   datos que ya son públicos en GitHub; no se lee nada privado.
4. Se envía a **OpenRouter** (openrouter.ai), que lo pasa a un modelo de
   lenguaje, el texto de la página (hasta 6.000 caracteres) y un resumen de los
   hallazgos: para redactar el diagnóstico y para proponer el rol, la
   experiencia, la ciudad y el nivel de inglés **tal como los dice la página**.
   Cada propuesta solo se acepta si trae una cita literal de la página.
   OpenRouter y el modelo están fuera de la Unión Europea: ahí hay una
   transferencia internacional.

**Tu salario no sale de tu navegador.** Si lo escribes en la pestaña «Salario»,
se compara allí mismo con los datos de mercado; no se envía al servidor ni se
guarda en ningún sitio, tampoco en tu navegador.

Los datos de mercado (salarios y ofertas tech en España) son del Tech Career
Report 2026 de Manfred (CC BY-NC 4.0), de la encuesta de Stack Overflow 2025
(ODbL 1.0), del INE y de Eurostat. Son cifras agregadas que viajan con la propia
web: no contienen datos de nadie y no se le envía nada tuyo a ninguno de ellos.

**Qué se guarda del análisis.** Para no repetir trabajo y para enseñar cómo
evoluciona una web, el servidor recuerda tres cosas, y solo estas:

1. **El informe completo**, durante **7 días** desde que se hizo: la parte de la
   web (puntuaciones, enlaces, botones, errores de consola, las dos capturas y la
   receta) y una copia de la «huella» de la página (un resumen matemático de su
   texto, sus enlaces y sus ficheros, para saber si ha cambiado). Pasados los 7
   días se borra.
2. **El informe del perfil** (nombre, rol, experiencia, ciudad y GitHub tal como
   salen de la página), durante **24 horas**. Pasadas, se borra.
3. **El historial**, durante **365 días** (un año): la dirección de la web, la
   fecha, la huella y **solo números**: las notas de la web y del perfil, las
   cuatro puntuaciones de Lighthouse, cuántos enlaces rotos, botones pequeños y
   errores de consola hubo, y si cada comprobación del perfil salió bien, con
   aviso, mal o sin comprobar. **Sin** nombre, ciudad, años ni texto de la
   página. Con él se cuenta cuántas webs se han analizado y se enseña el cambio
   desde el análisis anterior.

Una web se reaprovecha **aunque la analice otra persona**: quien pide el análisis
de una web ya analizada ve el informe guardado, con la fecha, y puede volver a
analizarla (siempre que haya cambiado, y si no, una vez cada 60 minutos).

No se guarda nada de quien hace el análisis: ni su dirección IP, ni nada que lo
identifique.

⚠️ Ten en cuenta una cosa: si la página que analizas tiene datos personales
—el nombre, el correo o el teléfono de la persona en su portafolio, por ejemplo—, esos
datos viajan a Google y a OpenRouter como parte del análisis, igual que si se los
pegaras tú. Por eso no se analizan páginas privadas.

**El registro técnico del servidor** anota la dirección que se analiza y si el
análisis falló, para detectar abusos y errores. No anota tu dirección IP. Se
sobrescribe solo (como mucho 30 MB) y se borra cada vez que se actualiza la web.

## Para qué

Para hacer el análisis que pides y, si nos escribes, para responderte. Los
informes y el historial guardados sirven para dos cosas: no repetir un análisis
que ya está hecho (y no gastar de más en PageSpeed, GitHub y el modelo) y
enseñar si una web ha mejorado. Para nada más.

## Base legal

La ejecución del servicio que has pedido (RGPD art. 6.1.b): pedir el análisis
de una dirección es pedir el servicio. Si nos escribes, tu consentimiento
(art. 6.1.a).

Para el registro técnico, y para guardar los informes y el historial de las webs
analizadas, el interés legítimo (RGPD art. 6.1.f): no repetir trabajo y enseñar
la evolución. Se pondera con que son datos que la propia persona publica en su
web, con un plazo corto (7 días el informe, 24 horas el perfil) y con un
historial que solo guarda números. Si no estás de acuerdo, puedes oponerte y
pedir el borrado (ver «Tus derechos»).

## Cuánto tiempo

El informe de la web, **7 días**. El informe del perfil, **24 horas**. El
historial de números, **365 días**. Pasado el plazo se borran solos (al arrancar
el servidor y cada hora). El registro técnico, hasta que se sobrescribe o se
actualiza la web. Un correo que nos mandes, lo que haga falta para responderte;
si pides que se borre, se borra.

## Con quién se comparte

Con nadie, salvo los proveedores que hacen funcionar el servicio, que solo
tratan los datos por encargo y no para lo suyo: **Hetzner Online GmbH**
(alquila el servidor donde corre la web, en Alemania), **Google** (API de
PageSpeed Insights), **GitHub** (su API pública) y **OpenRouter** (el
diagnóstico y la lectura del perfil). Les llega la
dirección a analizar, lo que hay en esa página y el usuario de GitHub; nunca tu
salario.
No se venden datos ni se ceden a terceros para publicidad.

## Tus derechos

Puedes pedir acceso, rectificación, supresión, limitación, portabilidad y
oposición escribiendo a ${CONTACTO}. **Para que se borre el informe y el
historial de una web**, escribe a ese correo con su dirección: se borran todos
los datos que haya de ella, sin esperar a que caduquen. Si no te respondemos como debemos, puedes
reclamar ante la **Agencia Española de Protección de Datos** (https://www.aepd.es).

## Edad mínima

**14 años.** Por debajo hace falta el consentimiento de madre, padre o tutor
(LOPDGDD art. 7).

## Cookies y medición

**Ninguna.** Esta web no usa cookies, ni propias ni de terceros, no guarda nada
en tu navegador —ni \`localStorage\`, ni \`sessionStorage\`— y no tiene analítica ni
contador de visitas. La portada enseña cuántas webs distintas se han analizado:
sale del historial de arriba, no de quien la visita.

La tipografía se descarga al compilar y se sirve desde este mismo dominio, así
que abrir la web no le pide nada a Google Fonts ni le da tu dirección IP.
`;

/** Las dos rutas legales se sirven como texto plano, no como página HTML. */
export function respuestaLegal(texto: string): Response {
  return new Response(texto, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Language': 'es',
      'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
