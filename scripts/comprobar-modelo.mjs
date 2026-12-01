#!/usr/bin/env node
// ¿Sigue existiendo en OpenRouter el modelo que usa FolioDoctor? Sale con 1 si no.
// La lista de modelos es pública (sin clave). Lo pasan la CI en cada subida y un
// workflow semanal: un modelo retirado no da error visible en la web, solo deja
// la receta vacía y el perfil «por reglas» (pasó el 01-12-2026).
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../src/lib/llm.ts', import.meta.url), 'utf8');
const model = process.env.OPENROUTER_MODEL?.trim() || src.match(/DEFAULT_LLM_MODEL = '([^']+)'/)?.[1];
if (!model) {
  console.error('No encuentro DEFAULT_LLM_MODEL en src/lib/llm.ts');
  process.exit(1);
}
const res = await fetch('https://openrouter.ai/api/v1/models', { signal: AbortSignal.timeout(20_000) });
if (!res.ok) {
  console.error(`OpenRouter no da la lista de modelos (${res.status}): no se puede comprobar.`);
  process.exit(1);
}
const { data } = await res.json();
const found = data.find((m) => m.id === model);
if (!found) {
  console.error(`El modelo ${model} ya no está en OpenRouter: la receta y la lectura del perfil fallan con 404. Cambia DEFAULT_LLM_MODEL en src/lib/llm.ts.`);
  process.exit(1);
}
const exp = found.expiration_date ? ` · se retira el ${found.expiration_date}` : '';
console.log(`Modelo ${model}: disponible${exp}.`);
if (found.expiration_date && Date.parse(found.expiration_date) - Date.now() < 30 * 86400_000) {
  console.error('Se retira en menos de 30 días: cámbialo ya.');
  process.exit(1);
}
