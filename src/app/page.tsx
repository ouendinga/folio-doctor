'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { AuditReport, ProfileReport } from '@/lib/types';
import { getScoreColorClass, getHealthStatusClass } from '@/lib/utils';
import { Recipe } from './components/Recipe';
import { bucketForYears, readMarket, type ExpBucket, readOfficial, roles as marketRoles, techCatalog, type MarketData, type OfficialData, type SoData } from '@/lib/market';
import marketJson from '@/data/market/manfred-tcr-2026.json';
import soJson from '@/data/market/stackoverflow-2025-es.json';
import officialJson from '@/data/market/oficiales-es.json';
import { Icon, type IconName } from './components/Icon';
import { ProfileTab } from './components/ProfileTab';
import { MarketFormView, MarketReadingView, type MarketForm } from './components/MarketTab';
import { SalaryTab } from './components/SalaryTab';
import { FichaTab } from './components/FichaTab';
import { evolutionLine, memoryLine, retryText } from '@/lib/evolution';

const MARKET = marketJson as unknown as MarketData;
const SO = soJson as unknown as SoData;
const OFFICIAL = officialJson as unknown as OfficialData;

type Tab = 'web' | 'perfil' | 'mercado' | 'salario' | 'ficha';
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'web', label: 'Web', icon: 'globe' },
  { id: 'perfil', label: 'Perfil', icon: 'user-round' },
  { id: 'mercado', label: 'Mercado', icon: 'trending-up' },
  { id: 'salario', label: 'Salario', icon: 'wallet' },
  { id: 'ficha', label: 'Ficha', icon: 'id-card' },
];

const SOURCE_TEXT = { web: 'de la web', github: 'del GitHub', reglas: 'de la web, por reglas' } as const;

// Formulario de mercado inicial a partir de lo deducido. Lo que no se dedujo
// queda vacío para que lo elija la persona, no con un valor por defecto.
const EMPTY_FORM: MarketForm = { role: null, exp: null, city: '', english: null, modality: null, stack: [] };

function initialForm(profile: ProfileReport | null): { form: MarketForm; from: Partial<Record<keyof MarketForm, string>> } {
  const inf = profile?.inferred;
  if (!inf) return { form: EMPTY_FORM, from: {} };
  const known = new Set(techCatalog(MARKET).map((t) => t.name));
  const from: Partial<Record<keyof MarketForm, string>> = {};
  if (inf.role.value && inf.role.source) from.role = SOURCE_TEXT[inf.role.source];
  if (inf.years.value != null && inf.years.source) from.exp = SOURCE_TEXT[inf.years.source];
  if (inf.city.value && inf.city.source) from.city = SOURCE_TEXT[inf.city.source];
  if (inf.english.value != null && inf.english.source) from.english = SOURCE_TEXT[inf.english.source];
  if (inf.modality.value && inf.modality.source) from.modality = SOURCE_TEXT[inf.modality.source];
  const stack = inf.stack.map((s) => s.name).filter((n) => known.has(n));
  if (stack.length) from.stack = 'de la web y del GitHub';
  return {
    form: {
      role: inf.role.value,
      exp: inf.years.value != null ? bucketForYears(inf.years.value) : null,
      city: inf.city.value ?? '',
      english: inf.english.value,
      modality: inf.modality.value,
      stack,
    },
    from,
  };
}

// Cada análisis va por su lado: el de la web (navegador + PageSpeed, lento) y el
// del perfil (HTML + GitHub + modelo). Cada pestaña espera solo al suyo.
type Flow<T> = { state: 'loading' } | { state: 'ok'; data: T } | { state: 'error'; error: string };

function Pending({ title, steps, step }: { title: string; steps?: string[]; step?: number }) {
  return (
    <div className="loading-container" aria-live="polite">
      <div className="pulse-wrapper">
        <div className="pulse-ring"></div>
        <div className="heartbeat-icon">
          <Icon name="heart-pulse" size={40} />
        </div>
      </div>
      <div className="loading-text">
        <h3>{title}</h3>
        {steps && <p className="loading-step">{steps[step ?? 0]}</p>}
      </div>
    </div>
  );
}

function FlowError({ what, error }: { what: string; error: string }) {
  return (
    <p className="note warn-note" role="alert">
      <Icon name="triangle-alert" size={16} /> No se pudo analizar {what}: {error}
    </p>
  );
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
          {!ran && 'El navegador no pudo abrir la web: enlaces, botones y consola quedan sin comprobar (no aprobados).'}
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
          {report.advice ? <Recipe markdown={report.advice} /> : <p>Sin receta.</p>}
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
                    <img src={report.screenshots.desktop} alt="La web en escritorio" />
                  </div>
                )}
                {report.screenshots.mobile && (
                  <div className="screenshot-box">
                    <span>Móvil (375 px)</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={report.screenshots.mobile} alt="La web en móvil" />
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

function Report({
  url,
  web,
  profile,
  webStep,
  startedAt,
  onReset,
  onRerun,
}: {
  url: string;
  startedAt: number;
  web: Flow<AuditReport>;
  profile: Flow<ProfileReport>;
  webStep: number;
  onReset: () => void;
  onRerun: () => void;
}) {
  const [tab, setTab] = useState<Tab>('web');
  const report = web.state === 'ok' ? web.data : null;
  const prof = profile.state === 'ok' ? profile.data : null;
  const profileDone = profile.state !== 'loading';
  const init = useMemo(() => initialForm(prof), [prof]);
  // Lo que toque la persona manda; hasta entonces, lo deducido (cuando llegue).
  const [manualForm, setManualForm] = useState<MarketForm | null>(null);
  const form = manualForm ?? (profileDone ? init.form : null);
  const [salary, setSalary] = useState<number | null>(null);
  const roles = useMemo(() => marketRoles(MARKET), []);

  // Sin esperar a rol ni experiencia: lo que falte se pide dentro, sin vaciar la pestaña.
  const reading = useMemo(
    () =>
      form
        ? readMarket(MARKET, { role: form.role, exp: form.exp, city: form.city || null, english: form.english, modality: form.modality, stack: form.stack, salary }, { so: SO })
        : null,
    [form, salary],
  );
  const pickExp = (b: ExpBucket) => form && setManualForm({ ...form, exp: b });

  const official = useMemo(() => readOfficial(OFFICIAL, salary), [salary]);

  const idx = TABS.findIndex((t) => t.id === tab);
  const go = (t: Tab) => {
    setTab(t);
    document.getElementById('report-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById(`tab-${t}`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  };
  const host = new URL(url).hostname;
  // Lo que el servidor recuerda de esta web: la fecha del análisis que se enseña,
  // cuándo se puede repetir y cómo ha cambiado desde el anterior.
  const memory = report?.memory;
  const wait = retryText(memory);
  const evolution = useMemo(
    () =>
      report || prof
        ? evolutionLine(
            [report?.memory?.previous, prof?.memory?.previous].filter((p): p is NonNullable<typeof p> => !!p),
            {
              webScore: report?.overallScore,
              brokenLinks: report && report.scraperRan !== false ? report.links.broken : null,
              profileScore: prof?.score,
            },
          )
        : null,
    [report, prof],
  );
  const pendingFor: Record<Tab, boolean> = {
    web: web.state === 'loading',
    perfil: profile.state === 'loading',
    mercado: profile.state === 'loading' && !manualForm,
    salario: profile.state === 'loading' && !manualForm,
    ficha: web.state === 'loading' || profile.state === 'loading',
  };

  const exportMarkdown = () => {
    if (!report) return;
    const md = `# Informe de FolioDoctor: ${host}

- Web: ${report.url}
- Fecha: ${new Date(report.timestamp).toLocaleString('es-ES')}
- Salud de la web: ${report.overallScore ?? 'sin medir'}
- Salud del perfil: ${prof?.score ?? 'sin medir'}

${report.advice || ''}
`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `foliodoctor-${host}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const ring = (label: string, flow: Flow<unknown>, value: number | null | undefined) => (
    <div className={`health-score-ring ${flow.state === 'loading' ? 'loading' : value == null ? 'unknown' : getHealthStatusClass(value)}`}>
      <div className="health-score-value">
        {flow.state === 'loading' ? <span className="spinner big" aria-label="Analizando" /> : (value ?? '—')}
        <span>{label}</span>
      </div>
    </div>
  );

  return (
    <div className="report-container">
      <div className="clinic-header-card">
        <div className="patient-info">
          <h2>{prof?.inferred.name.value || host}</h2>
          <p>
            <a href={url} target="_blank" rel="noreferrer" className="link">
              {url}
            </a>
          </p>
          <p className="timestamp">
            {report ? (memory ? memoryLine(memory) : `Analizado el ${new Date(report.timestamp).toLocaleString('es-ES')}`) : 'Analizando…'}
          </p>
          {evolution && <p className="evolution">{evolution}</p>}
          <div className="button-group no-print">
            <button onClick={onReset} className="action-btn">
              <Icon name="rotate-ccw" size={16} /> Analizar otra
            </button>
            {memory && (
              <button onClick={onRerun} className="action-btn" disabled={wait !== null}>
                <Icon name="refresh-cw" size={16} /> Volver a analizar
                {wait && <span className="btn-sub">disponible a las {wait}</span>}
              </button>
            )}
            {report && (
              <button onClick={exportMarkdown} className="action-btn">
                <Icon name="file-text" size={16} /> Receta (.md)
              </button>
            )}
          </div>
        </div>
        <div className="rings">
          {ring('Web', web, report?.overallScore)}
          {ring('Perfil', profile, prof?.score)}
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
            {pendingFor[t.id] && <span className="spinner" aria-label="cargando" />}
          </button>
        ))}
      </nav>

      {TABS.map((t) => (
        <section key={t.id} id={`panel-${t.id}`} role="tabpanel" aria-labelledby={`tab-${t.id}`} hidden={tab !== t.id} className="tab-panel">
          {t.id === 'web' &&
            (web.state === 'ok' ? (
              <WebTab report={web.data} />
            ) : web.state === 'error' ? (
              <FlowError what="la web" error={web.error} />
            ) : (
              <div className="tab-panel-inner">
                <Pending title="Analizando la web" steps={PROGRESS} step={webStep} />
                {prof && (
                  <p className="note center">
                    El perfil ya está listo.{' '}
                    <button type="button" className="link-btn" onClick={() => go('perfil')}>
                      Ver el perfil
                    </button>
                  </p>
                )}
              </div>
            ))}
          {t.id === 'perfil' &&
            (profile.state === 'ok' ? (
              <ProfileTab profile={profile.data} />
            ) : profile.state === 'error' ? (
              <FlowError what="el perfil" error={profile.error} />
            ) : (
              <Pending title="Leyendo la web y el GitHub" />
            ))}
          {t.id === 'mercado' && (
            <div className="tab-panel-inner">
              <div className="panel-intro">
                <div>
                  <h2>Lugar en el mercado tech</h2>
                  <p>Rol, experiencia, inglés y stack, cruzados con 127.665 profesionales y 167.645 ofertas tech en España.</p>
                </div>
              </div>
              {form ? (
                <>
                  <MarketFormView data={MARKET} form={form} setForm={setManualForm} roles={roles} inferredFrom={manualForm ? {} : init.from} />
                  {reading && <MarketReadingView data={MARKET} reading={reading} form={form} onExp={pickExp} />}
                </>
              ) : (
                <>
                  <Pending title="Rellenando la lectura con lo que diga la web" />
                  <button type="button" className="action-btn" onClick={() => setManualForm(EMPTY_FORM)}>
                    Rellenar a mano
                  </button>
                </>
              )}
            </div>
          )}
          {t.id === 'salario' &&
            (reading && form ? (
              <SalaryTab data={MARKET} reading={reading} form={form} onExp={pickExp} onRole={() => go('mercado')} official={official} salary={salary} setSalary={setSalary} />
            ) : (
              <div className="tab-panel-inner">
                <Pending title="Esperando al perfil" />
                <button type="button" className="action-btn" onClick={() => go('mercado')}>
                  <Icon name="arrow-left" size={16} /> Ir a Mercado
                </button>
              </div>
            ))}
          {t.id === 'ficha' && (
            <FichaTab
              url={url}
              report={report}
              profile={prof}
              reading={reading}
              data={MARKET}
              salary={salary}
              pending={{ web: web.state === 'loading', profile: profile.state === 'loading' }}
              when={report ? Date.parse(report.timestamp) : startedAt}
            />
          )}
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
        las cifras sin modificarlas; la tensión, la mediana por franjas y el percentil son cálculos nuestros. Segunda opinión:{' '}
        <a href={SO.meta.url} target="_blank" rel="noopener noreferrer">Stack Overflow Developer Survey {SO.meta.edition}</a>, {SO.meta.respondentsSpain}{' '}
        respuestas desde España, licencia <a href={SO.meta.licenseUrl} target="_blank" rel="noopener noreferrer">ODbL 1.0</a>. Referencia oficial:
        elaboración propia con datos extraídos del sitio web del INE (www.ine.es,{' '}
        <a href={OFFICIAL.ine.licenseUrl} target="_blank" rel="noopener noreferrer">CC BY 4.0</a>) y de{' '}
        <a href={OFFICIAL.eurostat.url} target="_blank" rel="noopener noreferrer">Eurostat</a>.
      </p>
    </div>
  );
}

const PROGRESS = [
  'Abriendo la web en un navegador de verdad…',
  'Recorriendo enlaces y botones…',
  'Leyendo el perfil y el GitHub…',
  'Midiendo con Lighthouse (lo más lento)…',
  'Escribiendo la receta…',
];

// Un reintento si la petición se pierde por el camino (red, o 502/503/504 del
// proxy): el análisis solo lee, repetirlo no hace daño. Cubre el instante del
// relevo en que el contenedor viejo ya no atiende y el proxy aún no lo sabe.
const RETRYABLE = new Set([502, 503, 504]);

// El servidor contestó con un error (a diferencia de un fallo de red).
class HttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// Hasta 5 intentos con espera creciente. Un reintento no repite el análisis: el
// servidor lo engancha al que ya está en marcha (src/lib/shared.ts). Chrome corta
// las peticiones largas con ERR_NETWORK_CHANGED si cambia la red del equipo.
const MAX_ATTEMPTS = 5;
async function postJson<T>(path: string, body: unknown): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const wait = () => new Promise((r) => setTimeout(r, 1500 * attempt));
    let res: Response;
    try {
      res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch (e) {
      if (attempt < MAX_ATTEMPTS) {
        await wait();
        continue;
      }
      throw e;
    }
    if (RETRYABLE.has(res.status) && attempt < MAX_ATTEMPTS) {
      await wait();
      continue;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new HttpError(data.error || `Error ${res.status}`, res.status);
    return data as T;
  }
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Error de red o tiempo agotado.');

export default function Home() {
  const [url, setUrl] = useState('');
  const [github, setGithub] = useState('');
  const [session, setSession] = useState<{ id: number; url: string; target: string; github: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [rejected, setRejected] = useState<string | null>(null);
  const [portfolios, setPortfolios] = useState<number | null>(null);
  const [web, setWeb] = useState<Flow<AuditReport>>({ state: 'loading' });
  const [profile, setProfile] = useState<Flow<ProfileReport>>({ state: 'loading' });
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const webLoading = !!session && web.state === 'loading';
  useEffect(() => {
    if (!webLoading) return;
    const id = setInterval(() => setStep((s) => Math.min(s + 1, PROGRESS.length - 1)), 6000);
    return () => clearInterval(id);
  }, [webLoading]);

  // Cuántas webs distintas se han analizado (sale del historial del servidor).
  // Si no hay base de datos, el servidor dice 0 y no se enseña nada.
  useEffect(() => {
    fetch('/api/stats')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => typeof d?.portfolios === 'number' && setPortfolios(d.portfolios))
      .catch(() => undefined);
  }, []);

  // Lanza los dos análisis a la vez; cada uno pinta lo suyo cuando llega. Si la
  // persona ya ha pedido otro análisis, la respuesta vieja se descarta.
  // `force` es «Volver a analizar»: el servidor decide si toca ya (una vez por hora).
  const launch = (shown: string, target: string, githubUser: string, force: boolean) => {
    const id = Date.now();
    setError(null);
    setStep(0);
    setWeb({ state: 'loading' });
    setProfile({ state: 'loading' });
    setSession({ id, url: shown, target, github: githubUser });
    const still = (fn: () => void) => setSession((cur) => (cur?.id === id ? (fn(), cur) : cur));
    const extra = force ? { force: true } : {};
    postJson<AuditReport>('/api/audit', { url: target, ...extra }).then(
      (data) => still(() => setWeb({ state: 'ok', data })),
      (err) => still(() => setWeb({ state: 'error', error: errorText(err) })),
    );
    postJson<ProfileReport>('/api/profile', { url: target, github: githubUser || undefined, ...extra }).then(
      (data) => still(() => setProfile({ state: 'ok', data })),
      (err) => still(() => setProfile({ state: 'error', error: errorText(err) })),
    );
  };

  const handleAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = url.trim();
    if (!target || checking) return;
    let shown: string;
    try {
      shown = new URL(/^https?:\/\//i.test(target) ? target : `https://${target}`).toString();
    } catch {
      setError('Esa dirección no es válida.');
      return;
    }
    setError(null);
    setRejected(null);
    setChecking(true);
    // Antes de analizar nada: ¿es un portfolio? Si no lo es, se dice por qué y no
    // se lanza ningún análisis. Si la comprobación falla por otra causa, se sigue:
    // las rutas de análisis vuelven a aplicar el filtro en el servidor.
    try {
      const check = await postJson<{ portfolio: boolean; reason?: string }>('/api/check', { url: target });
      if (check.portfolio === false) {
        setRejected(check.reason || 'Esa dirección no parece un portfolio.');
        setChecking(false);
        return;
      }
    } catch (err) {
      if (err instanceof HttpError && err.status === 400) {
        setError(err.message);
        setChecking(false);
        return;
      }
    }
    setChecking(false);
    launch(shown, target, github.trim(), false);
  };

  const reset = () => {
    setSession(null);
    setUrl('');
    setGithub('');
    setError(null);
    setRejected(null);
  };

  return (
    <>
      <header>
        <div className="header-container">
          <Link
            href="/"
            className="logo"
            aria-label="FolioDoctor, ir al inicio"
            onClick={(e) => {
              e.preventDefault();
              reset();
              window.scrollTo({ top: 0 });
            }}
          >
            <Icon name="stethoscope" size={26} /> FolioDoctor
          </Link>
          <div className="nav-links">
            <a href="https://github.com/ouendinga/folio-doctor" target="_blank" rel="noopener noreferrer">
              <Icon name="github" size={16} /> Código
            </a>
          </div>
        </div>
      </header>

      <main>
        {!session && (
          <section className="hero">
            <h1>Un portafolio, su perfil y su lugar en el mercado</h1>
            <p>
              Abre la web de un portafolio en un navegador de verdad, valora sus proyectos y su GitHub, y señala qué arreglar primero, cuánto
              cobra su rol y cómo está frente a las ofertas tech en España.
            </p>

            <div className="audit-form-container">
              <form onSubmit={handleAudit} className="audit-form">
                <label className="sr-only" htmlFor="fd-url">
                  Dirección del portafolio a analizar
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
                  <button type="submit" className="submit-btn" disabled={!url.trim() || checking}>
                    {checking ? 'Comprobando…' : 'Analizar'}
                  </button>
                </div>
                <label className="github-field">
                  <Icon name="github" size={16} />
                  <span className="sr-only">Usuario de GitHub</span>
                  <input
                    type="text"
                    placeholder="Usuario de GitHub (opcional, si la web no lo enlaza)"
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
              {rejected && (
                <p className="note warn-note not-portfolio" role="alert">
                  <Icon name="triangle-alert" size={16} /> <span>{rejected}</span>
                </p>
              )}
              {portfolios != null && portfolios >= 1 && (
                <p className="counter">
                  {portfolios.toLocaleString('es-ES')} {portfolios === 1 ? 'portfolio analizado' : 'portfolios analizados'}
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

        {session && (
          <Report
            key={session.id}
            url={session.url}
            startedAt={session.id}
            web={web}
            profile={profile}
            webStep={step}
            onReset={reset}
            onRerun={() => launch(session.url, session.target, session.github, true)}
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
          (CC BY-NC 4.0). Código abierto bajo{' '}
          <a href="https://github.com/ouendinga/folio-doctor/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">
            AGPL-3.0
          </a>
          .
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
