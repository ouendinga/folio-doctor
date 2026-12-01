import { parseRecipe, type Inline } from '@/lib/recipe';

// La receta de la IA como tarjetas, una por sección. Nada de HTML inyectado:
// el texto del modelo (que leyó una página ajena) solo llega como texto.
function Text({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.kind === 'strong' ? <strong key={i}>{p.text}</strong> : p.kind === 'em' ? <em key={i}>{p.text}</em> : p.kind === 'code' ? <code key={i}>{p.text}</code> : <span key={i}>{p.text}</span>,
      )}
    </>
  );
}

export function Recipe({ markdown }: { markdown: string }) {
  const sections = parseRecipe(markdown);
  if (!sections.length) return <p>Sin receta.</p>;
  return (
    <div className="recipe-cards">
      {sections.map((s, i) => (
        <section key={i} className="recipe-card">
          {s.title && (
            <h3>
              <Text parts={s.title} />
            </h3>
          )}
          {s.blocks.map((b, j) =>
            b.kind === 'p' ? (
              <p key={j}>
                <Text parts={b.inline} />
              </p>
            ) : b.kind === 'ul' ? (
              <ul key={j}>
                {b.items.map((it, k) => (
                  <li key={k}>
                    <Text parts={it} />
                  </li>
                ))}
              </ul>
            ) : (
              <ol key={j}>
                {b.items.map((it, k) => (
                  <li key={k}>
                    <Text parts={it} />
                  </li>
                ))}
              </ol>
            ),
          )}
        </section>
      ))}
    </div>
  );
}
