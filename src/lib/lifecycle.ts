// Apagado ordenado para el relevo de Coolify (sin cortar análisis a medias).
//
// Lo que pasaba (01-12-2026, medido): en el relevo, Coolify arranca el contenedor
// nuevo y para el viejo con SIGTERM. Next, por defecto, deja entonces de aceptar
// conexiones, pero Traefik sigue repartiendo entre los dos mientras el viejo
// exista: la mitad de las peticiones daban 502 y un análisis a medias acabó en
// 504. Con NEXT_MANUAL_SIG_HANDLE (Dockerfile), el apagado es nuestro:
//   1. la salud pasa a 503 → Docker lo marca enfermo → Traefik deja de mandarle;
//   2. mientras tanto se sigue atendiendo todo, como si nada;
//   3. se sale cuando ya no queda ningún análisis en curso y Traefik ha tenido
//      tiempo de quitarlo, o al llegar al tope (Coolify mata a los 30 s).
//
// El estado vive en globalThis: la instrumentación y las rutas son paquetes
// distintos de Next pero el mismo proceso.

interface LifeState {
  inflight: number;
  drainingSince: number | null;
}

const KEY = Symbol.for('foliodoctor.lifecycle');

function state(): LifeState {
  const g = globalThis as unknown as Record<symbol, LifeState | undefined>;
  return (g[KEY] ??= { inflight: 0, drainingSince: null });
}

// Envuelve una petición larga (análisis o perfil) para que el apagado la espere.
export async function track<T>(fn: () => Promise<T>): Promise<T> {
  const s = state();
  s.inflight++;
  try {
    return await fn();
  } finally {
    s.inflight--;
  }
}

export const isDraining = () => state().drainingSince !== null;
export const inflight = () => state().inflight;

// Tiempo para que Docker vea la salud en rojo (3 fallos cada 2 s) y Traefik lo quite.
export const MIN_DRAIN_MS = 10_000;
// Coolify para el contenedor con 30 s de margen: salir antes de que lo maten.
export const MAX_DRAIN_MS = 27_000;

// Puro: ¿ya se puede salir?
export function canExit(elapsedMs: number, running: number): boolean {
  if (elapsedMs >= MAX_DRAIN_MS) return true;
  return elapsedMs >= MIN_DRAIN_MS && running === 0;
}

export function startDrain(exit: (code: number) => void = (c) => process.exit(c)): void {
  const s = state();
  if (s.drainingSince !== null) return; // segunda señal: ya estamos en ello
  s.drainingSince = Date.now();
  console.log(`[FolioDoctor] Apagado ordenado: ${s.inflight} análisis en curso.`);
  const timer = setInterval(() => {
    const elapsed = Date.now() - (s.drainingSince ?? Date.now());
    if (!canExit(elapsed, s.inflight)) return;
    clearInterval(timer);
    if (s.inflight > 0) console.warn(`[FolioDoctor] Se acaba el margen con ${s.inflight} análisis sin terminar.`);
    exit(0);
  }, 250);
  timer.unref(); // el servidor HTTP ya mantiene vivo el proceso
}

export function installSignalHandlers(): void {
  process.once('SIGTERM', () => startDrain());
  process.once('SIGINT', () => startDrain());
}
