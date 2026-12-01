# Cómo participar

Gracias por querer mejorar FolioDoctor. Es un proyecto personal, gratuito y sin uso
comercial; se aceptan propuestas que encajen con eso.

## Antes de empezar

- **Avisos y propuestas**: abre una *issue* con qué pasa, con qué web (si es pública) y
  qué esperabas. Para un fallo de seguridad, no abras una *issue* pública: escribe a la
  dirección de contacto del aviso legal de https://foliodoctor.alvarosolis.dev.
- **Cambios de código**: haz un *fork* y abre una *pull request* contra `main`. Los
  cambios grandes, mejor después de hablarlo en una *issue*.

## Normas del código

Las reglas completas están en `AGENTS.md`. Las que más se olvidan:

- **Código en inglés; comentarios y textos de interfaz en castellano.**
- **Textos impersonales**: quien usa la web puede estar analizando la página de otra
  persona. Nada de «tu perfil»: «Perfil profesional».
- **Sin aprobados por ausencia**: lo que no se pudo comprobar se enseña «sin
  comprobar», nunca como bueno.
- **La IA propone, el código decide**: lo que dice el modelo solo vale con una cita
  literal de la página; las cifras de mercado y salario no las toca nunca.
- **Toda petición a una URL que escribe el usuario pasa por `src/lib/safeUrl.ts`.**
- **CSS a mano**, sin frameworks de estilos ni librerías de componentes.
- **Ninguna dependencia nueva sin justificarla**: quién la mantiene, desde cuándo y qué
  ejecuta al instalarse.
- **Datos de terceros**: cada fichero de `src/data/market/` cita su fuente y su
  licencia (`LICENCIAS.md`). Los de Manfred no admiten uso comercial.

## Comprobar antes de la *pull request*

```bash
npm ci
npm test            # unidad
npm run lint
npm run typecheck
npm run build
npm start -- -p 3000 &
BASE_URL=http://localhost:3000 npm run e2e   # móvil (360 px) y escritorio
```

La CI ejecuta lo mismo en cada *pull request*. Las variables (`OPENROUTER_API_KEY`,
`PAGESPEED_API_KEY`, `GITHUB_TOKEN`) son opcionales en local: sin ellas, lo que dependa
de esos servicios sale «sin medir».

## Licencia de las contribuciones

Al enviar una contribución aceptas que se publique bajo la misma licencia del proyecto,
**AGPL-3.0 o posterior** con el término de atribución de `NOTICE.md`. Tu nombre queda
en la historia de git.
