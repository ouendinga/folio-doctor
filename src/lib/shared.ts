// Un mismo análisis pedido dos veces se hace una vez.
//
// Por qué (01-12-2026, medido con Chrome contra producción): un análisis dura
// 20-40 s y Chrome corta la petición con net::ERR_NETWORK_CHANGED en cuanto
// cambia algo en la red del equipo. El servidor lo terminaba igual, pero el
// reintento del navegador volvía a empezar de cero y caía otra vez. Ahora el
// reintento se engancha al análisis en curso, o recoge el resultado si acaba
// de terminar. Solo en memoria y unos minutos: nada se escribe en disco.

interface Entry<T> {
  promise: Promise<T>;
  doneAt: number | null;
}

const KEY = Symbol.for('foliodoctor.shared');
function store(): Map<string, Entry<unknown>> {
  const g = globalThis as unknown as Record<symbol, Map<string, Entry<unknown>> | undefined>;
  return (g[KEY] ??= new Map());
}

export const KEEP_MS = 3 * 60_000;

export function shareRun<T>(key: string, run: () => Promise<T>, now = Date.now, keepMs = KEEP_MS): Promise<T> {
  const map = store();
  for (const [k, e] of map) if (e.doneAt != null && now() - e.doneAt > keepMs) map.delete(k);
  const hit = map.get(key) as Entry<T> | undefined;
  if (hit) return hit.promise;
  const entry: Entry<T> = { promise: Promise.resolve(), doneAt: null } as unknown as Entry<T>;
  entry.promise = run().then(
    (v) => {
      entry.doneAt = now();
      return v;
    },
    (e) => {
      map.delete(key); // un fallo no se guarda: el siguiente intento vuelve a probar
      throw e;
    },
  );
  map.set(key, entry as Entry<unknown>);
  return entry.promise;
}

export function _resetShared() {
  store().clear();
}
