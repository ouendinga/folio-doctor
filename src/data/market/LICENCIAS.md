# Licencias de los datos de mercado

Cada fichero conserva la licencia de su fuente. FolioDoctor es gratuito y sin
uso comercial (decisión de Álvaro, 01-12-2026): es condición de la primera.

| Fichero | Fuente | Licencia | Qué exige |
|---|---|---|---|
| `manfred-tcr-2026.json` | [Manfred · Tech Career Report 2026](https://www.getmanfred.com/tech-career-report) | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.es) | Citar la fuente e indicar cambios; **sin uso comercial** |
| `oficiales-es.json` (INE) | [INE · Encuesta de Estructura Salarial 2022, tabla 36830](https://www.ine.es/jaxiT3/Tabla.htm?t=36830) | [CC BY 4.0](https://www.ine.es/dyngs/AYU/index.htm?cid=125) | Citar «Elaboración propia con datos extraídos del sitio web del INE: www.ine.es»; no sugerir que el INE respalda el uso |
| `oficiales-es.json` (Eurostat) | [Eurostat · SES 2022, `earn_ses22_49`](https://ec.europa.eu/eurostat/databrowser/view/earn_ses22_49/default/table) | [Reutilización citando la fuente](https://ec.europa.eu/eurostat/web/main/help/copyright-notice) (Decisión 2011/833/UE) | Citar la fuente |
| `stackoverflow-2025-es.json` | [Stack Overflow Developer Survey 2025](https://survey.stackoverflow.co/2025/) (microdatos, solo España) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | Atribuir; **esta base derivada se publica también bajo ODbL 1.0** (compartir igual) |

## Atribución de la base derivada de Stack Overflow

`stackoverflow-2025-es.json` contiene información de la Stack Overflow Developer
Survey 2025, que se publica bajo la Open Database License (ODbL) 1.0. Este
fichero es una base de datos derivada (agregados por rol y experiencia de quien
responde desde España, generados con `scripts/extraer-stackoverflow.py`) y se
distribuye bajo la misma licencia, ODbL 1.0:
https://opendatacommons.org/licenses/odbl/1-0/

Los contenidos individuales de la encuesta están bajo la Database Contents
License (DbCL) 1.0.
