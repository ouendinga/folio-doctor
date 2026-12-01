// La receta de la IA, leída a secciones: lo que escribió de verdad el modelo el 01-12-2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inlineText, parseInline, parseRecipe } from '../src/lib/recipe.ts';

const REAL = `### 🩺 1. Diagnóstico General (Salud del Paciente)

El paciente presenta un mensaje claro.

*   **Incidencia:** El script de \`Cloudflare Turnstile\` falla.

---

### 💊 2. Tratamiento Inmediato (Enlaces y Botones)

*   **Incidencia:** A nivel de enlaces, el informe arroja \`0\` errores.
*   **Cirugía de Urgencia (Consola JavaScript):** Debes intervenir el script.

* *Acción:* Revisa la directiva \`Content Security Policy (CSP)\` de tu cabecera HTTP.

---

### 📋 3. Receta Médica (Acciones Prioritarias)

1. **Pon tu rol arriba.** Que se lea en dos segundos.
2. **Arregla el formulario.**
   - Prueba el envío en catalán.
`;

test('receta: una sección por título, sin las rayas de separación', () => {
  const s = parseRecipe(REAL);
  assert.deepEqual(s.map((x) => inlineText(x.title!)), [
    '🩺 1. Diagnóstico General (Salud del Paciente)',
    '💊 2. Tratamiento Inmediato (Enlaces y Botones)',
    '📋 3. Receta Médica (Acciones Prioritarias)',
  ]);
  const all = JSON.stringify(s);
  assert.ok(!all.includes('---'));
});

test('receta: listas, negritas, código y el «* *Acción:*» mal cerrado', () => {
  const [, tto, receta] = parseRecipe(REAL);
  const ul = tto.blocks.find((b) => b.kind === 'ul');
  assert.ok(ul && ul.kind === 'ul');
  assert.equal(ul.items.length, 3);
  assert.deepEqual(ul.items[0].slice(0, 2), [
    { kind: 'strong', text: 'Incidencia:' },
    { kind: 'text', text: ' A nivel de enlaces, el informe arroja ' },
  ]);
  assert.ok(ul.items[0].some((t) => t.kind === 'code' && t.text === '0'));
  const accion = ul.items[2];
  assert.deepEqual(accion[0], { kind: 'em', text: 'Acción:' });
  assert.ok(!inlineText(accion).includes('*'));
  const ol = receta.blocks[0];
  assert.ok(ol.kind === 'ol' && ol.items.length === 3); // la viñeta sangrada no rompe la lista
});

test('receta: texto sin títulos y título en negrita', () => {
  assert.equal(parseRecipe('Solo un párrafo.')[0].title, null);
  const s = parseRecipe('**1. Diagnóstico**\nTodo bien.');
  assert.equal(inlineText(s[0].title!), '1. Diagnóstico');
  assert.deepEqual(parseInline('a <b>x</b> `y`'), [
    { kind: 'text', text: 'a <b>x</b> ' },
    { kind: 'code', text: 'y' },
  ]); // el HTML queda como texto: React lo escapa
});

test('receta: títulos que el modelo escribe solo con un emoji delante, sin ###', () => {
  const md = '🩺 Diagnóstico General (Salud del Paciente)\n\nEl examen clínico del portfolio revela una salud técnica envidiable.\n\n\n💊 Tratamiento Inmediato (Enlaces y Botones)\n\nNo hay botones rotos.\n\n📋 Receta Médica\n\n1. **Simplificar** la portada.';
  const s = parseRecipe(md);
  assert.deepEqual(s.map((x) => inlineText(x.title!)), ['🩺 Diagnóstico General (Salud del Paciente)', '💊 Tratamiento Inmediato (Enlaces y Botones)', '📋 Receta Médica']);
  // Una frase que empieza por emoji pero acaba en punto sigue siendo texto.
  assert.equal(parseRecipe('🚀 Todo listo para publicar.')[0].title, null);
});
