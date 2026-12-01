# FolioDoctor en el VPS (Coolify). Next en modo standalone y Chromium dentro: es
# lo que en Vercel no arrancaba. Debian y no Alpine porque Playwright solo trae
# Chromium para glibc. Versión de Node fijada. Despliegue: README, «Despliegue».
FROM node:22.23.4-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22.23.4-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22.23.4-bookworm-slim AS run
WORKDIR /app
# NEXT_MANUAL_SIG_HANDLE: el apagado lo lleva src/lib/lifecycle.ts (relevo sin
# cortar análisis a medias).
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright NEXT_MANUAL_SIG_HANDLE=true \
    FOLIO_DATA_DIR=/data
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
# El trazado de Next se deja ficheros de Playwright que se cargan por ruta (en
# Vercel faltaba `browsers.json`): se copian los paquetes enteros.
COPY --from=deps --chown=node:node /app/node_modules/playwright ./node_modules/playwright
COPY --from=deps --chown=node:node /app/node_modules/playwright-core ./node_modules/playwright-core
# Solo el Chromium sin interfaz (headless shell) y sus bibliotecas del sistema,
# con la misma versión de Playwright que usa la app. curl, para el chequeo de
# salud de Coolify, que se ejecuta dentro del contenedor.
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates \
 && node node_modules/playwright/cli.js install --with-deps --only-shell chromium \
 && rm -rf /var/lib/apt/lists/* /tmp/*
# Memoria de informes (SQLite, src/lib/store.ts): el volumen con nombre que monta
# Coolify en /data hereda el dueño de la carpeta, así que `node` puede escribir.
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=2s --timeout=3s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "server.js"]
