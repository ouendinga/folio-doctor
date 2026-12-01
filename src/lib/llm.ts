// Modelo de lenguaje de OpenRouter para la receta y la lectura del perfil.
// Los proveedores retiran modelos sin avisar (el 01-12-2026, gemini-2.5-flash
// daba 404 y todo salía «por reglas» sin que nadie lo viera): el nombre vive
// aquí, se puede cambiar sin tocar código con OPENROUTER_MODEL, y la CI y una
// comprobación semanal (scripts/comprobar-modelo.mjs) fallan si deja de existir.
export const DEFAULT_LLM_MODEL = 'google/gemini-3.5-flash-lite';
export const llmModel = () => process.env.OPENROUTER_MODEL?.trim() || DEFAULT_LLM_MODEL;
