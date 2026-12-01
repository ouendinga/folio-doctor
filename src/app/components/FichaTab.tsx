'use client';

import type { AuditReport, ProfileReport } from '@/lib/types';
import { EXP_LABELS, ENGLISH_LABELS, type MarketData, type MarketReading } from '@/lib/market';
import { fmtEur, fmtX } from '@/lib/format';
import { Icon } from './Icon';
import { VerdictTag } from './MarketTab';

export interface FichaItem {
  title: string;
  detail: string;
  origin: 'web' | 'perfil' | 'mercado';
}

// Lo que más suma, en orden: lo roto de la web, lo que falla del perfil (por
// peso), y lo que proponen los datos de mercado.
export function fichaItems(report: AuditReport | null, profile: ProfileReport | null, reading: MarketReading | null): FichaItem[] {
  const items: FichaItem[] = [];
  if (report && report.scraperRan !== false) {
    if (report.links.broken) items.push({ origin: 'web', title: `Arreglar ${report.links.broken} enlace${report.links.broken === 1 ? '' : 's'} roto${report.links.broken === 1 ? '' : 's'}`, detail: 'Un enlace roto a un proyecto es una puerta cerrada.' });
    if (report.buttons.broken) items.push({ origin: 'web', title: `Agrandar ${report.buttons.broken} botón${report.buttons.broken === 1 ? '' : 'es'}`, detail: 'Bajan de 44×44 px: en el móvil no se dejan pulsar.' });
  }
  const checks = profile?.checks ?? [];
  const order = { fail: 0, warn: 1, ok: 2, skip: 3 } as const;
  for (const c of [...checks].filter((c) => c.fix && (c.status === 'fail' || c.status === 'warn')).sort((a, b) => order[a.status] - order[b.status] || b.weight - a.weight)) {
    items.push({ origin: 'perfil', title: c.label, detail: c.fix! });
  }
  for (const s of reading?.suggestions ?? []) items.push({ origin: 'mercado', title: s.title, detail: s.detail });
  return items;
}

export function fichaMarkdown(url: string, report: AuditReport | null, profile: ProfileReport | null, reading: MarketReading | null, data: MarketData, name: string | null): string {
  const host = new URL(url).hostname;
  const lines = [
    `# Ficha de ${name || host}`,
    '',
    `- Web: ${url}`,
    `- Fecha: ${new Date().toLocaleDateString('es-ES')}`,
    `- Salud de la web: ${report?.overallScore ?? 'sin medir'}${report?.overallScore != null ? '/100' : ''}`,
    `- Salud del perfil: ${profile?.score ?? 'sin medir'}${profile?.score != null ? '/100' : ''}`,
  ];
  if (reading) {
    const q = reading.salary?.earn ?? null;
    lines.push(
      `- Rol: ${reading.role?.name ?? 'sin elegir'} · ${reading.experience ? EXP_LABELS[reading.experience.bucket] : 'experiencia sin indicar'}`,
      `- Tensión del rol: ${reading.role?.tension != null ? `${fmtX(reading.role.tension)} (ofertas / talento)` : 'sin dato'}`,
      q ? `- Lo que cobra hoy su casilla: ${fmtEur(q[1])} – ${fmtEur(q[3])} (P25–P75), mediana ${fmtEur(q[2])}` : '- Lo que cobra hoy su casilla: sin dato',
    );
    if (reading.experience) lines.push(`- Mediana ofertada de su nivel: ${fmtEur(reading.experience.levelMedian)}`);
    if (reading.english.level != null) lines.push(`- Inglés: ${ENGLISH_LABELS[reading.english.level]}`);
  }
  lines.push('', '## Lo que más suma', '');
  fichaItems(report, profile, reading)
    .slice(0, 6)
    .forEach((it, i) => lines.push(`${i + 1}. **${it.title}** (${it.origin}). ${it.detail}`));
  lines.push(
    '',
    '---',
    `Datos de mercado: ${data.meta.source} (${data.meta.url}), licencia ${data.meta.license}. FolioDoctor solo selecciona y cruza sus cifras; no las modifica.`,
    'Generado con FolioDoctor · https://foliodoctor.alvarosolis.dev',
  );
  return lines.join('\n');
}

function Score({ label, value, foot }: { label: string; value: number | null; foot: string }) {
  const cls = value == null ? 'skip' : value >= 80 ? 'ok' : value >= 50 ? 'warn' : 'fail';
  return (
    <div className={`ficha-score ${cls}`}>
      <span className="ficha-score-value num">{value ?? '—'}</span>
      <span className="ficha-score-label">{label}</span>
      <span className="ficha-score-foot">{foot}</span>
    </div>
  );
}

export function FichaTab({
  url,
  report,
  profile,
  reading,
  data,
  salary,
  pending,
  when,
}: {
  url: string;
  report: AuditReport | null;
  profile: ProfileReport | null;
  reading: MarketReading | null;
  data: MarketData;
  salary: number | null;
  pending: { web: boolean; profile: boolean };
  when: number; // instante del análisis (ms)
}) {
  const name = profile?.inferred.name.value ?? null;
  const host = new URL(url).hostname;
  const items = fichaItems(report, profile, reading).slice(0, 6);
  const q = reading?.salary?.earn ?? null;
  const p = reading?.salary?.yours?.percentile;
  const exp = reading?.experience ?? null;

  const download = () => {
    const blob = new Blob([fichaMarkdown(url, report, profile, reading, data, name)], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ficha-foliodoctor-${host}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="tab-panel-inner">
      <article className="ficha" aria-label="Ficha">
        <div className="ficha-head">
          <div>
            <span className="ficha-kicker">
              <Icon name="id-card" size={16} /> Ficha FolioDoctor · {new Date(when).toLocaleDateString('es-ES')}
            </span>
            <h2>{name || host}</h2>
            <p className="ficha-sub">
              {reading?.role ? reading.role.name : 'Rol sin elegir'}
              {exp ? ` · ${EXP_LABELS[exp.bucket]}` : ' · experiencia sin indicar'}
              {reading?.city && ` · ${reading.city.name}`}
            </p>
          </div>
        </div>

        <div className="ficha-scores">
          <Score
            label="Web"
            value={report?.overallScore ?? null}
            foot={pending.web ? 'analizando…' : !report ? 'no se pudo analizar' : report.lighthouse.measured === false ? 'PageSpeed no respondió' : 'Lighthouse y navegador'}
          />
          <Score label="Perfil" value={profile?.score ?? null} foot={pending.profile ? 'analizando…' : 'proyectos, contacto, GitHub'} />
          <div className="ficha-score market">
            <span className="ficha-score-value num">{reading?.role?.tension != null ? fmtX(reading.role.tension) : '—'}</span>
            <span className="ficha-score-label">Tensión del rol</span>
            <span className="ficha-score-foot">{reading?.role ? <VerdictTag verdict={reading.role.verdict} /> : 'sin rol elegido en Mercado'}</span>
          </div>
        </div>

        {reading && exp && (
          <div className="ficha-salary">
            <div>
              <span className="tile-label">Lo que cobra hoy su casilla</span>
              <span className="tile-value num">{q ? `${fmtEur(q[1])} – ${fmtEur(q[3])}` : '—'}</span>
              <span className="tile-foot">{q ? `P25–P75 · mediana ${fmtEur(q[2])}` : 'muestra pequeña'}</span>
            </div>
            <div>
              <span className="tile-label">{salary && p ? 'Posición del salario' : 'Ofertas de su nivel'}</span>
              <span className="tile-value num">{salary && p ? (p.outside === 'below' ? '< P10' : p.outside === 'above' ? '> P90' : `P${p.p}`) : fmtEur(exp.levelMedian)}</span>
              <span className="tile-foot">{salary && p ? 'frente a su rol y experiencia' : `mediana, nivel «${exp.levelName}»`}</span>
            </div>
          </div>
        )}

        <section className="ficha-plan">
          <h3>Lo que más suma</h3>
          {pending.web || pending.profile ? (
            <p className="note">
              <span className="spinner" aria-hidden="true" /> Falta {pending.web && pending.profile ? 'la web y el perfil' : pending.web ? 'la web' : 'el perfil'}: la lista se completa sola.
            </p>
          ) : null}
          {items.length ? (
            <ol>
              {items.map((it) => (
                <li key={`${it.origin}-${it.title}`}>
                  <span className={`origin ${it.origin}`}>{it.origin}</span>
                  <b>{it.title}.</b> {it.detail}
                </li>
              ))}
            </ol>
          ) : pending.web || pending.profile ? null : (
            <p>No hay nada urgente: la web, el perfil y el stack están en buena forma.</p>
          )}
        </section>

        <p className="ficha-foot small">
          Datos de mercado: <a href={data.meta.url} target="_blank" rel="noopener noreferrer">{data.meta.source}</a>, licencia{' '}
          <a href={data.meta.licenseUrl} target="_blank" rel="noopener noreferrer">{data.meta.license}</a>. FolioDoctor solo selecciona y cruza sus
          cifras. El salario comparado no sale del navegador.
        </p>
      </article>

      <div className="button-group no-print">
        <button type="button" className="action-btn" onClick={download}>
          <Icon name="download" size={16} /> Descargar ficha (.md)
        </button>
        <button type="button" className="action-btn" onClick={() => window.print()}>
          <Icon name="printer" size={16} /> Guardar PDF
        </button>
      </div>
    </div>
  );
}
