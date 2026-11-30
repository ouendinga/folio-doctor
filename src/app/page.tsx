'use client';

import { useEffect, useMemo, useState } from 'react';
import { AuditReport } from '@/lib/types';
import { markdownToHtml, getScoreColorClass, getHealthStatusClass } from '@/lib/utils';
import { bucketForYears, readMarket, roles as marketRoles, techCatalog, type MarketData } from '@/lib/market';
import marketJson from '@/data/market/manfred-tcr-2026.json';
import { Icon, type IconName } from './components/Icon';
import { ProfileTab } from './components/ProfileTab';
import { MarketFormView, MarketReadingView, type MarketForm } from './components/MarketTab';
import { SalaryTab } from './components/SalaryTab';
import { FichaTab } from './components/FichaTab';

const MARKET = marketJson as unknown as MarketData;

type Tab = 'web' | 'perfil' | 'mercado' | 'salario' | 'ficha';
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'web', label: 'Web', icon: 'globe' },
  { id: 'perfil', label: 'Perfil', icon: 'user-round' },
  { id: 'mercado', label: 'Mercado', icon: 'trending-up' },
  { id: 'salario', label: 'Salario', icon: 'wallet' },
  { id: 'ficha', label: 'Ficha', icon: 'id-card' },
];

const SOURCE_TEXT = { web: 'de tu web', github: 'de tu GitHub', reglas: 'de tu web, por reglas' } as const;

// Formulario de mercado inicial a partir de lo deducido. Lo que no se dedujo
// queda vacío para que lo elija la persona, no con un valor por defecto.
function initialForm(report: AuditReport): { form: MarketForm; from: Partial<Record<keyof MarketForm, string>> } {
  const inf = report.profile?.inferred;
  const known = new Set(techCatalog(MARKET).map((t) => t.name));
  const from: Partial<Record<keyof MarketForm, string>> = {};
  if (inf?.role.value && inf.role.source) from.role = SOURCE_TEXT[inf.role.source];
  if (inf?.years.value != null && inf.years.source) from.exp = SOURCE_TEXT[inf.years.source];
  if (inf?.city.value && inf.city.source) from.city = SOURCE_TEXT[inf.city.source];
  if (inf?.english.value != null && inf.english.source) from.english = SOURCE_TEXT[inf.english.source];
  if (inf?.modality.value && inf.modality.source) from.modality = SOURCE_TEXT[inf.modality.source];
  const stack = (inf?.stack ?? []).map((s) => s.name).filter((n) => known.has(n));
  if (stack.length) from.stack = 'de tu web y tu GitHub';
  return {
    form: {
      role: inf?.role.value ?? null,
      exp: inf?.years.value != null ? bucketForYears(inf.years.value) : null,
      city: inf?.city.value ?? '',
      english: inf?.english.value ?? null,
      modality: inf?.modality.value ?? null,
      stack,
    },
    from,
  };
}

function WebTab({ report }: { report: AuditReport }) {
  const lhMeasured = report.lighthouse.measured !== false;
  const ran = report.scraperRan !== false;
  const lh: [string, number][] = [
    ['Rendimiento', report.lighthouse.performance],
    ['Accesibilidad', report.lighthouse.accessibility],
    ['Buenas prácticas', report.lighthouse.bestPractices],
    ['SEO', report.lighthouse.seo],
  ];
  return (
    <div className="tab-panel-inner">
      {(!lhMeasured || !ran) && (
        <p className="note warn-note">
          <Icon name="triangle-alert" size={16} />
          {!lhMeasured && 'PageSpeed no respondió: las cifras de Lighthouse no se han medido. '}
          {!ran && 'El navegador no pudo abrir tu web: enlaces, botones y consola quedan sin comprobar (no aprobados).'}
        </p>
      )}
      <div className="score-grid">
        {lh.map(([label, value]) => (
          <div className="score-card" key={label}>
            <h3>{label}</h3>
            <div className={`score ${lhMeasured ? getScoreColorClass(value) : 'muted'}`}>{lhMeasured ? value : '—'}</div>
          </div>
        ))}
      </div>

      <div className="report-columns">
        <div className="clinical-recipe">
          <h2>
            <Icon name="stethoscope" /> Receta (IA)
          </h2>
          {report.advice ? <div dangerouslySetInnerHTML={{ __html: markdownToHtml(report.advice) }} /> : <p>Sin receta.</p>}
        </div>

        <div className="details-column">
          <div className="detail-section-card">
            <h2>
              Enlaces rastreados
              <span className={`badge ${!ran ? 'muted' : report.links.broken > 0 ? 'red' : 'green'}`}>{ran ? `${report.links.broken} rotos` : 'sin comprobar'}</span>
            </h2>
            <div className="detail-list">
              {report.links.items.map((link, idx) => (
                <div className="detail-item" key={idx}>
                  <div className="title">«{link.text || 'Sin texto'}»</div>
                  <div className="subtitle">{link.url}</div>
                  <div className={`status-indicator ${link.ok ? 'success' : 'failure'}`}>
                    <Icon name={link.ok ? 'circle-check' : 'circle-x'} size={14} /> {link.ok ? 'Activo' : 'Roto'} ({String(link.status)})
                  </div>
                </div>
              ))}
              {report.links.items.length === 0 && <div className="text-secondary">{ran ? 'No hay enlaces en la página.' : 'No se pudo mirar.'}</div>}
            </div>
          </div>

          <div className="detail-section-card">
            <h2>
              Interactividad y CTAs
              <span className={`badge ${!ran ? 'muted' : report.buttons.broken > 0 ? 'red' : 'green'}`}>{ran ? `${report.buttons.broken} con alertas` : 'sin comprobar'}</span>
            </h2>
            <div className="detail-list">
              {report.buttons.items.map((btn, idx) => (
                <div className="detail-item" key={idx}>
                  <div className="title">
                    <code>&lt;{btn.tag}&gt;</code>: «{btn.text}»
                  </div>
                  {btn.issues && btn.issues.length > 0 && <div className="subtitle warn-text">{btn.issues.join(' ')}</div>}
                  <div className={`status-indicator ${btn.isClickableAreaOk ? 'success' : 'failure'}`}>
                    <Icon name={btn.isClickableAreaOk ? 'circle-check' : 'triangle-alert'} size={14} />
                    {btn.isClickableAreaOk ? ' Área de clic correcta' : ' Área de clic pequeña'}
                    <span className={btn.hasHover ? 'ok-text' : 'warn-text'}> · {btn.hasHover ? 'hover activo' : 'sin hover'}</span>
                  </div>
                </div>
              ))}
              {report.buttons.items.length === 0 && <div className="text-secondary">{ran ? 'No hay botones ni CTA.' : 'No se pudo mirar.'}</div>}
            </div>
          </div>

          <div className="detail-section-card">
            <h2>
              Consola del navegador
              <span className={`badge ${!ran ? 'muted' : report.consoleErrors.length > 0 ? 'red' : 'green'}`}>{ran ? `${report.consoleErrors.length} errores` : 'sin comprobar'}</span>
            </h2>
            <div className="detail-list">
              {report.consoleErrors.map((err, idx) => (
                <div className="detail-item" key={idx}>
                  <div className="title error-text">
                    [{err.type}] {err.text}
                  </div>
                  {err.location && <div className="subtitle">{err.location}</div>}
                </div>
              ))}
              {report.consoleErrors.length === 0 && (
                <div className={ran ? 'ok-text' : 'text-secondary'}>{ran ? 'Cero errores de JavaScript durante el rastreo.' : 'No se pudo mirar.'}</div>
              )}
            </div>
          </div>

          {(report.screenshots.desktop || report.screenshots.mobile) && (
            <div className="detail-section-card">
              <h2>Capturas</h2>
              <div className="screenshots-container">
                {report.screenshots.desktop && (
                  <div className="screenshot-box">
                    <span>Escritorio (1280 px)</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={report.screenshots.desktop} alt="Tu web en escritorio" />
                  </div>
                )}
                {report.screenshots.mobile && (
                  <div className="screenshot-box">
                    <span>Móvil (375 px)</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={report.screenshots.mobile} alt="Tu web en móvil" />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function NeedsChoice() {
  return (
    <p className="note">
      <Icon name="info" size={14} /> Elige tu rol y tu experiencia arriba para ver tu lectura de mercado.
    </p>
  );
}

function Report({ report, onReset }: { report: AuditReport; onReset: () => void }) {
  const [tab, setTab] = useState<Tab>('web');
  const init = useMemo(() => initialForm(report), [report]);
  const [form, setForm] = useState<MarketForm>(init.form);
  const [salary, setSalary] = useState<number | null>(null);
  const roles = useMemo(() => marketRoles(MARKET), []);

  const reading = useMemo(
    () =>
      form.role && form.exp
        ? readMarket(MARKET, { role: form.role, exp: form.exp, city: form.city || null, english: form.english, modality: form.modality, stack: form.stack, salary })
        : null,
    [form, salary],
  );

  const idx = TABS.findIndex((t) => t.id === tab);
  const go = (t: Tab) => {
    setTab(t);
    document.getElementById('report-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById(`tab-${t}`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  };

  const exportMarkdown = () => {
    const md = `# Informe de FolioDoctor: ${new URL(report.url).hostname}

- Web: ${report.url}
- Fecha: ${new Date(report.timestamp).toLocaleString('es-ES')}
- Salud de la web: ${report.overallScore ?? 'sin medir'}
- Salud del perfil: ${report.profile?.score ?? 'sin medir'}

${report.advice || ''}
`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `foliodoctor-${new URL(report.url).hostname}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="report-container">
      <div className="clinic-header-card">
        <div className="patient-info">
          <h2>{report.profile?.inferred.name.value || new URL(report.url).hostname}</h2>
          <p>
            <a href={report.url} target="_blank" rel="noreferrer" className="link">
              {report.url}
            </a>
          </p>
          <p className="timestamp">Analizado el {new Date(report.timestamp).toLocaleString('es-ES')}</p>
          <div className="button-group no-print">
            <button onClick={onReset} className="action-btn">
              <Icon name="rotate-ccw" size={16} /> Analizar otra
            </button>
            <button onClick={exportMarkdown} className="action-btn">
              <Icon name="file-text" size={16} /> Receta (.md)
            </button>
          </div>
        </div>
        <div className="rings">
          <div className={`health-score-ring ${report.overallScore == null ? 'unknown' : getHealthStatusClass(report.overallScore)}`}>
            <div className="health-score-value">
              {report.overallScore ?? '—'}
              <span>Web</span>
            </div>
          </div>
          {report.profile && (
            <div className={`health-score-ring ${report.profile.score == null ? 'unknown' : getHealthStatusClass(report.profile.score)}`}>
              <div className="health-score-value">
                {report.profile.score ?? '—'}
                <span>Perfil</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <nav id="report-tabs" className="tabs no-print" role="tablist" aria-label="Partes del informe">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            className="tab"
            onClick={(e) => {
              setTab(t.id);
              e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' });
            }}
          >
            <span className="tab-step num">{i + 1}</span>
            <Icon name={t.icon} size={16} />
            {t.label}
          </button>
        ))}
      </nav>

      {TABS.map((t) => (
        <section key={t.id} id={`panel-${t.id}`} role="tabpanel" aria-labelledby={`tab-${t.id}`} hidden={tab !== t.id} className="tab-panel">
          {t.id === 'web' && <WebTab report={report} />}
          {t.id === 'perfil' &&
            (report.profile ? <ProfileTab profile={report.profile} /> : <p className="note">Este informe no trae análisis de perfil.</p>)}
          {t.id === 'mercado' && (
            <div className="tab-panel-inner">
              <div className="panel-intro">
                <div>
                  <h2>Tu lugar en el mercado tech</h2>
                  <p>Tu rol, tu experiencia, tu inglés y tu stack, cruzados con 127.665 profesionales y 167.645 ofertas tech en España.</p>
                </div>
              </div>
              <MarketFormView data={MARKET} form={form} setForm={setForm} roles={roles} inferredFrom={init.from} />
              {reading ? <MarketReadingView reading={reading} form={form} /> : <NeedsChoice />}
            </div>
          )}
          {t.id === 'salario' &&
            (reading ? (
              <SalaryTab reading={reading} salary={salary} setSalary={setSalary} />
            ) : (
              <div className="tab-panel-inner">
                <NeedsChoice />
                <button type="button" className="action-btn" onClick={() => go('mercado')}>
                  <Icon name="arrow-left" size={16} /> Ir a Mercado
                </button>
              </div>
            ))}
          {t.id === 'ficha' && <FichaTab report={report} reading={reading} data={MARKET} salary={salary} />}
        </section>
      ))}

      <div className="tab-nav no-print">
        {idx > 0 && (
          <button type="button" className="action-btn" onClick={() => go(TABS[idx - 1].id)}>
            <Icon name="arrow-left" size={16} /> {TABS[idx - 1].label}
          </button>
        )}
        {idx < TABS.length - 1 && (
          <button type="button" className="submit-btn next-btn" onClick={() => go(TABS[idx + 1].id)}>
            Siguiente: {TABS[idx + 1].label} <Icon name="arrow-right" size={16} />
          </button>
        )}
      </div>

      <p className="sources small">
        Datos de mercado: <a href={MARKET.meta.url} target="_blank" rel="noopener noreferrer">{MARKET.meta.source}</a> ({MARKET.meta.edition}),
        licencia <a href={MARKET.meta.licenseUrl} target="_blank" rel="noopener noreferrer">{MARKET.meta.license}</a>. Talento: lo que pide la
        comunidad Manfred para cambiar de trabajo; ofertas: las de los últimos 12 meses recogidas por TheirStack. FolioDoctor selecciona y cruza
        las cifras sin modificarlas; la tensión, la mediana por franjas y el percentil son cálculos nuestros.
      </p>
    </div>
  );
}

const PROGRESS = [
  'Abriendo tu web en un navegador de verdad…',
  'Recorriendo enlaces y botones…',
  'Leyendo tu perfil y tu GitHub…',
  'Midiendo con Lighthouse (lo más lento)…',
  'Escribiendo la receta…',
];

export default function Home() {
  const [url, setUrl] = useState('');
  const [github, setGithub] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AuditReport | null>(null);

  useEffect(() => {
    if (!loading) return;
    const id = setInterval(() => setStep((s) => Math.min(s + 1, PROGRESS.length - 1)), 6000);
    return () => clearInterval(id);
  }, [loading]);

  const handleAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;
    setStep(0);
    setLoading(true);
    setError(null);
    setReport(null);
    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, github: github.trim() || undefined }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'No se pudo analizar la web.');
      }
      setReport(await res.json());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error de red o tiempo agotado. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <header>
        <div className="header-container">
          <div className="logo">
            <Icon name="stethoscope" size={26} /> FolioDoctor
          </div>
          <div className="nav-links">
            <a href="https://github.com/ouendinga/folio-doctor" target="_blank" rel="noopener noreferrer">
              <Icon name="github" size={16} /> Código
            </a>
          </div>
        </div>
      </header>

      <main>
        {!report && !loading && (
          <section className="hero">
            <h1>Tu portafolio, tu perfil y tu lugar en el mercado</h1>
            <p>
              Abro tu web en un navegador de verdad, miro tus proyectos y tu GitHub, y te digo qué arreglar primero, cuánto cobra tu rol y
              cómo estás frente a las ofertas tech en España.
            </p>

            <div className="audit-form-container">
              <form onSubmit={handleAudit} className="audit-form">
                <label className="sr-only" htmlFor="fd-url">
                  Dirección de tu portafolio
                </label>
                <div className="form-group">
                  <input
                    id="fd-url"
                    type="text"
                    placeholder="https://tuportafolio.dev"
                    className="url-input"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    required
                  />
                  <button type="submit" className="submit-btn" disabled={!url}>
                    Analizar
                  </button>
                </div>
                <label className="github-field">
                  <Icon name="github" size={16} />
                  <span className="sr-only">Usuario de GitHub</span>
                  <input
                    type="text"
                    placeholder="Usuario de GitHub (opcional, si no lo enlazas en tu web)"
                    value={github}
                    onChange={(e) => setGithub(e.target.value)}
                    autoComplete="off"
                  />
                </label>
              </form>
              {error && (
                <p className="error-text form-error" role="alert">
                  <Icon name="triangle-alert" size={16} /> {error}
                </p>
              )}
            </div>
            <ol className="hero-steps">
              {TABS.map((t, i) => (
                <li key={t.id}>
                  <span className="tab-step num">{i + 1}</span>
                  <Icon name={t.icon} size={16} />
                  {t.label}
                </li>
              ))}
            </ol>
          </section>
        )}

        {loading && (
          <div className="loading-container" aria-live="polite">
            <div className="pulse-wrapper">
              <div className="pulse-ring"></div>
              <div className="heartbeat-icon">
                <Icon name="heart-pulse" size={40} />
              </div>
            </div>
            <div className="loading-text">
              <h3>Analizando</h3>
              <p className="loading-step">{PROGRESS[step]}</p>
            </div>
          </div>
        )}

        {report && !loading && (
          <Report
            report={report}
            onReset={() => {
              setReport(null);
              setUrl('');
              setGithub('');
              setError(null);
            }}
          />
        )}
      </main>

      <footer>
        <p>
          &copy; {new Date().getFullYear()} FolioDoctor, de{' '}
          <a href="https://github.com/ouendinga" target="_blank" rel="noopener noreferrer">
            Álvaro Solís
          </a>
          . Datos de mercado de{' '}
          <a href="https://www.getmanfred.com/tech-career-report" target="_blank" rel="noopener noreferrer">
            Manfred
          </a>{' '}
          (CC BY-NC 4.0).
        </p>
        <p className="legal-links">
          <a href="/aviso-legal">Aviso legal</a>
          {' · '}
          <a href="/privacidad">Privacidad</a>
        </p>
      </footer>
    </>
  );
}
