// Turnos de navegador. Cada Chromium come 150-300 MB y el contenedor del VPS
// tiene un tope de memoria: diez análisis a la vez no deben tumbarlo, así que
// los que sobran esperan turno. Si la espera se alarga, se rinden y el informe
// dice «sin comprobar», como cuando no hay navegador.
//
// Módulo puro: se prueba con `node --test`.

export type Release = () => void;

export function createSlots(max: number) {
  let busy = 0;
  const waiting: ((release: Release) => void)[] = [];

  function makeRelease(): Release {
    let done = false;
    return () => {
      if (done) return; // soltar dos veces no puede regalar un turno
      done = true;
      const next = waiting.shift();
      if (next) next(makeRelease());
      else busy--;
    };
  }

  // null si no llega turno a tiempo.
  function acquire(waitMs: number): Promise<Release | null> {
    if (busy < max) {
      busy++;
      return Promise.resolve(makeRelease());
    }
    return new Promise((resolve) => {
      const take = (release: Release) => {
        clearTimeout(timer);
        resolve(release);
      };
      const timer = setTimeout(() => {
        const i = waiting.indexOf(take);
        if (i >= 0) waiting.splice(i, 1);
        resolve(null);
      }, waitMs);
      waiting.push(take);
    });
  }

  return { acquire, stats: () => ({ busy, waiting: waiting.length }) };
}

// Dos navegadores a la vez como mucho en todo el proceso (análisis web y
// lectura del perfil cuando la página se pinta con JavaScript).
export const browserSlots = createSlots(Number(process.env.FOLIO_MAX_BROWSERS) || 2);
