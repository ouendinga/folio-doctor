// Se ejecuta una vez al arrancar el servidor.
//  - Abre la memoria de informes y purga lo caducado (src/lib/store.ts); si no
//    se puede abrir, la app sigue sin memoria.
//  - Solo en la imagen del VPS (NEXT_MANUAL_SIG_HANDLE en el Dockerfile) el
//    apagado lo llevamos nosotros: ver src/lib/lifecycle.ts. En local y en la
//    CI, Next como siempre.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { getStore } = await import('./lib/store');
  getStore();
  if (!process.env.NEXT_MANUAL_SIG_HANDLE) return;
  const { installSignalHandlers } = await import('./lib/lifecycle');
  installSignalHandlers();
}
