// La receta de la IA llega en Markdown, y cada modelo lo escribe a su manera
// (el 01-12-2026, gemini-3.5-flash-lite metía `---` entre secciones, viñetas
// anidadas y «* *Acción:*»). Aquí se lee a una estructura simple —secciones con
// título, párrafos y listas— que la interfaz pinta como tarjetas sin inyectar
// HTML. Puro, para poder probarlo.

export type Inline = { kind: 'text' | 'strong' | 'em' | 'code'; text: string };
export type Block = { kind: 'p'; inline: Inline[] } | { kind: 'ul' | 'ol'; items: Inline[][] };
export interface RecipeSection {
  title: Inline[] | null; // null: texto antes del primer título
  blocks: Block[];
}

const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/; // ---, ***, ___
const HEADING = /^\s*#{1,6}\s+(.+?)\s*#*\s*$/;
const BOLD_LINE = /^\s*\*\*(.+?)\*\*:?\s*$/; // «**1. Diagnóstico**» como título
// Línea corta que empieza por emoji y no acaba en punto: «🩺 Diagnóstico General (Salud del Paciente)».
// Así escribe los títulos gemini-3.5-flash-lite cuando no pone «###» (01-12-2026).
const EMOJI_LINE = /^\s*(\p{Extended_Pictographic}\uFE0F?\s*[^.!?]{2,90})$/u;
const BULLET = /^\s*[-*•]\s+(.+)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.+)$/;

// **negrita**, *cursiva* o _cursiva_, `código`. Lo que no cierra se queda como texto.
export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|`([^`]+)`|\*([^*\s][^*]*?)\*|_([^_\s][^_]*?)_/g;
  let last = 0;
  for (const m of s.matchAll(re)) {
    if (m.index! > last) out.push({ kind: 'text', text: s.slice(last, m.index) });
    if (m[1] != null) out.push({ kind: 'strong', text: m[1] });
    else if (m[2] != null) out.push({ kind: 'code', text: m[2] });
    else out.push({ kind: 'em', text: (m[3] ?? m[4])! });
    last = m.index! + m[0].length;
  }
  if (last < s.length) out.push({ kind: 'text', text: s.slice(last) });
  // Restos de marcas sueltas («* *Acción:*» deja un «*» huérfano al principio).
  return out.map((t) => (t.kind === 'text' ? { ...t, text: t.text.replace(/(^|\s)\*(?=\s|$)/g, '$1') } : t)).filter((t) => t.text.trim() || t.kind === 'text');
}

export function parseRecipe(md: string): RecipeSection[] {
  const sections: RecipeSection[] = [];
  let cur: RecipeSection = { title: null, blocks: [] };
  let para: string[] = [];
  let list: { kind: 'ul' | 'ol'; items: Inline[][] } | null = null;

  const flushPara = () => {
    if (para.length) cur.blocks.push({ kind: 'p', inline: parseInline(para.join(' ')) });
    para = [];
  };
  const flushList = () => {
    if (list?.items.length) cur.blocks.push(list);
    list = null;
  };
  const startSection = (title: string) => {
    flushPara();
    flushList();
    if (cur.title || cur.blocks.length) sections.push(cur);
    cur = { title: parseInline(title), blocks: [] };
  };

  for (const raw of md.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd();
    if (!line.trim() || RULE.test(line) || /^\s*```/.test(line)) {
      flushPara();
      if (!line.trim()) continue;
      flushList();
      continue;
    }
    const h = HEADING.exec(line) ?? BOLD_LINE.exec(line) ?? EMOJI_LINE.exec(line);
    if (h) {
      startSection(h[1]);
      continue;
    }
    const b = BULLET.exec(line);
    const n = b ? null : NUMBERED.exec(line);
    if (b || n) {
      flushPara();
      const kind = b ? 'ul' : 'ol';
      // Una viñeta sangrada dentro de una lista numerada sigue en la misma lista.
      if (!list || (list.kind !== kind && !/^\s{2,}/.test(line))) {
        flushList();
        list = { kind, items: [] };
      }
      list.items.push(parseInline((b ?? n)![1]));
      continue;
    }
    // Texto seguido de una lista sangrada: continúa el último punto.
    if (list && /^\s{2,}/.test(raw)) {
      const items = (list as { items: Inline[][] }).items;
      items[items.length - 1].push({ kind: 'text', text: ' ' }, ...parseInline(line.trim()));
      continue;
    }
    flushList();
    para.push(line.trim());
  }
  flushPara();
  flushList();
  if (cur.title || cur.blocks.length) sections.push(cur);
  return sections;
}

// Texto plano de una línea en línea (para la exportación y las pruebas).
export const inlineText = (xs: Inline[]) => xs.map((x) => x.text).join('');
