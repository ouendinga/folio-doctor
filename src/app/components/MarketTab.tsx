'use client';

import {
  EXP_BUCKETS,
  EXP_LABELS,
  ENGLISH_LABELS,
  MODALITY_LABELS,
  canonicalTech,
  rolesBoard,
  techCatalog,
  type MarketData,
  type MarketReading,
  type Modality,
  type ExpBucket,
  type TechReading,
  type TensionVerdict,
  type EnglishLevel,
} from '@/lib/market';
import { fmtEur, fmtPct, fmtX } from '@/lib/format';
import { Icon, type IconName } from './Icon';

export interface MarketForm {
  role: string | null;
  exp: ExpBucket | null;
  city: string;
  english: EnglishLevel | null;
  modality: Modality | null;
  stack: string[];
}

const VERDICT: Record<TensionVerdict, { label: string; icon: IconName; cls: string }> = {
  tension: { label: 'Más ofertas que talento', icon: 'trending-up', cls: 'ok' },
  equilibrio: { label: 'Equilibrado', icon: 'circle-minus', cls: 'neutral' },
  saturado: { label: 'Más talento que ofertas', icon: 'triangle-alert', cls: 'warn' },
};

export function VerdictTag({ verdict, ratio }: { verdict: TensionVerdict | null; ratio?: number | null }) {
  if (!verdict) return <span className="status-tag skip">Sin dato</span>;
  const v = VERDICT[verdict];
  return (
    <span className={`status-tag ${v.cls}`}>
      <Icon name={v.icon} size={14} />
      {v.label}
      {ratio != null && <b className="num"> · {fmtX(ratio)}</b>}
    </span>
  );
}

// Grupos del informe para elegir stack; lo que solo sale en las ofertas va aparte.
function stackGroups(data: MarketData): [string, string[]][] {
  const groups: [string, string[]][] = Object.entries(data.talent.techByArea).map(([area, rows]) => [area, rows.map(([n]) => canonicalTech(n))]);
  const seen = new Set(groups.flatMap(([, g]) => g));
  const extra = techCatalog(data)
    .map((t) => t.name)
    .filter((n) => !seen.has(n));
  groups.push(['Más en las ofertas', extra]);
  return groups;
}

// Tramo de experiencia en un toque: es el único dato que casi ninguna web dice
// y sin él no hay «casilla» de salario.
export function ExpPicker({ value, onPick }: { value: ExpBucket | null; onPick: (b: ExpBucket) => void }) {
  return (
    <div className="chip-row" role="group" aria-label="Años de experiencia">
      {EXP_BUCKETS.map((b) => (
        <button type="button" key={b} className="chip-toggle" aria-pressed={value === b} onClick={() => onPick(b)}>
          {EXP_LABELS[b]}
        </button>
      ))}
    </div>
  );
}

function profileSummary(form: MarketForm): { text: string; missing: boolean }[] {
  return [
    { text: form.role ?? 'Rol sin elegir', missing: !form.role },
    { text: form.exp ? EXP_LABELS[form.exp] : 'Experiencia sin indicar', missing: !form.exp },
    { text: form.city || 'Ciudad sin indicar', missing: !form.city },
    { text: form.english != null ? `Inglés ${ENGLISH_LABELS[form.english].split(' ')[0].toLowerCase()}` : 'Inglés sin indicar', missing: form.english == null },
    { text: form.modality ? MODALITY_LABELS[form.modality] : 'Modalidad sin indicar', missing: !form.modality },
    { text: `${form.stack.length} tecnología${form.stack.length === 1 ? '' : 's'}`, missing: form.stack.length === 0 },
  ];
}

export function MarketFormView({
  data,
  form,
  setForm,
  roles,
  inferredFrom,
}: {
  data: MarketData;
  form: MarketForm;
  setForm: (f: MarketForm) => void;
  roles: string[];
  inferredFrom: Partial<Record<keyof MarketForm, string>>;
}) {
  const set = <K extends keyof MarketForm>(k: K, v: MarketForm[K]) => setForm({ ...form, [k]: v });
  const toggle = (name: string) => set('stack', form.stack.includes(name) ? form.stack.filter((s) => s !== name) : [...form.stack, name]);
  const hint = (k: keyof MarketForm) => inferredFrom[k] && <span className="field-hint">Deducido {inferredFrom[k]}</span>;

  return (
    <section className="detail-section-card market-form">
      <details className="profile-details" open={!form.role}>
        <summary className="profile-bar">
          <span className="profile-bar-label">
            <Icon name="user-round" size={16} /> Perfil para el mercado
          </span>
          <span className="profile-chips">
            {profileSummary(form).map((c) => (
              <span key={c.text} className={`profile-chip ${c.missing ? 'missing' : ''}`}>
                {c.text}
              </span>
            ))}
          </span>
          <span className="summary-action">Ajustar</span>
        </summary>
        <p className="muted small">
          Se rellena lo que se ha podido deducir de la web y del GitHub. Si algo no cuadra, se puede cambiar: la lectura se recalcula al momento
          y nada de esto se envía a ningún sitio.
        </p>
        <div className="form-grid">
          <label className="field">
            <span>Rol</span>
            <select value={form.role ?? ''} onChange={(e) => set('role', e.target.value || null)}>
              <option value="">Elegir rol</option>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            {hint('role')}
          </label>
          <label className="field">
            <span>Experiencia</span>
            <select value={form.exp ?? ''} onChange={(e) => set('exp', (e.target.value || null) as ExpBucket | null)}>
              <option value="">Elegir experiencia</option>
              {EXP_BUCKETS.map((b) => (
                <option key={b} value={b}>
                  {EXP_LABELS[b]}
                </option>
              ))}
            </select>
            {hint('exp')}
          </label>
          <label className="field">
            <span>Ciudad</span>
            <input list="fd-cities" value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="Madrid, Barcelona…" />
            <datalist id="fd-cities">
              {data.offers.cities.map(([c]) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            {hint('city')}
          </label>
          <label className="field">
            <span>Inglés</span>
            <select value={form.english ?? ''} onChange={(e) => set('english', e.target.value === '' ? null : (Number(e.target.value) as EnglishLevel))}>
              <option value="">Sin indicar</option>
              {ENGLISH_LABELS.map((l, i) => (
                <option key={l} value={i}>
                  {l}
                </option>
              ))}
            </select>
            {hint('english')}
          </label>
          <label className="field">
            <span>Modalidad</span>
            <select value={form.modality ?? ''} onChange={(e) => set('modality', (e.target.value || null) as Modality | null)}>
              <option value="">Sin indicar</option>
              {(Object.keys(MODALITY_LABELS) as Modality[]).map((m) => (
                <option key={m} value={m}>
                  {MODALITY_LABELS[m]}
                </option>
              ))}
            </select>
            {hint('modality')}
          </label>
        </div>
        <div className="stack-picker">
          <span className="field-title">
            Stack {hint('stack')}
          </span>
          {stackGroups(data).map(([group, names]) => (
            <div key={group} className="stack-group">
              <span className="stack-group-name">{group}</span>
              <div className="chip-row">
                {names.map((n) => (
                  <button type="button" key={n} className="chip-toggle" aria-pressed={form.stack.includes(n)} onClick={() => toggle(n)}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}

function PairBars({ talent, offers }: { talent: number | null; offers: number | null }) {
  const max = Math.max(talent ?? 0, offers ?? 0, 1);
  return (
    <div className="pair-bars" role="img" aria-label={`Talento ${fmtPct(talent)}, ofertas ${fmtPct(offers)}`}>
      <div className="pair-row">
        <span className="pair-name">Talento</span>
        <span className="pair-track">
          <span className="pair-fill talent" style={{ width: `${((talent ?? 0) / max) * 100}%` }} />
        </span>
        <span className="pair-value num">{fmtPct(talent)}</span>
      </div>
      <div className="pair-row">
        <span className="pair-name">Ofertas</span>
        <span className="pair-track">
          <span className="pair-fill offers" style={{ width: `${((offers ?? 0) / max) * 100}%` }} />
        </span>
        <span className="pair-value num">{fmtPct(offers)}</span>
      </div>
    </div>
  );
}

// Barra divergente de la tensión (ofertas / talento) en escala logarítmica:
// a la derecha, más ofertas que gente; a la izquierda, más gente que ofertas.
function TensionBar({ t, verdict }: { t: number | null; verdict: TensionVerdict | null }) {
  if (t == null) return <span className="tension-track" />;
  const x = Math.max(-3, Math.min(3, Math.log2(t))) / 3; // -1…1
  const w = Math.abs(x) * 50;
  return (
    <span className="tension-track" aria-hidden="true">
      <span className={`tension-fill ${verdict ?? ''}`} style={x >= 0 ? { left: '50%', width: `${w}%` } : { left: `${50 - w}%`, width: `${w}%` }} />
    </span>
  );
}

function Section({ icon, title, intro, children }: { icon: IconName; title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="detail-section-card">
      <h3>
        <Icon name={icon} /> {title}
      </h3>
      {intro && <p className="small muted">{intro}</p>}
      {children}
    </section>
  );
}

function stackSplit(reading: MarketReading) {
  const mine = reading.stack;
  const withData = mine.filter((t) => t.verdict);
  return {
    hot: withData.filter((t) => t.verdict === 'tension').sort((a, b) => b.tension! - a.tension!),
    crowded: withData.filter((t) => t.verdict === 'saturado').sort((a, b) => a.tension! - b.tension!),
    noData: mine.filter((t) => !t.verdict),
  };
}

// Lo primero que se ve: tres conclusiones con su cifra, sin tener que leer nada más.
function MarketSummary({ reading, form, onExp }: { reading: MarketReading; form: MarketForm; onExp: (b: ExpBucket) => void }) {
  const r = reading.role;
  const s = stackSplit(reading);
  return (
    <>
      {!form.exp && (
        <div className="ask-card">
          <p>
            <b>Falta un dato: los años de experiencia.</b> La web no lo dice. Con él sale el nivel, lo que cobra y pide su casilla y si un
            salario queda por encima o por debajo.
          </p>
          <ExpPicker value={form.exp} onPick={onExp} />
        </div>
      )}
      <div className="stat-tiles">
        <div className="tile">
          <span className="tile-label">Rol</span>
          <span className="tile-value">{r ? (r.tension != null ? fmtX(r.tension) : '—') : '—'}</span>
          <span className="tile-foot">
            {r ? (r.verdict ? `${VERDICT[r.verdict].label.toLowerCase()} · ${r.name}` : `${r.name}: las ofertas no lo separan`) : 'sin rol elegido'}
          </span>
        </div>
        <div className="tile">
          <span className="tile-label">Stack</span>
          <span className="tile-value">
            {s.hot.length} <span className="tile-of">de {reading.stack.length}</span>
          </span>
          <span className="tile-foot">
            {reading.stack.length
              ? `con más ofertas que gente${s.hot[0] ? ` (sobre todo ${s.hot.slice(0, 2).map((t) => t.name).join(' y ')})` : ''}`
              : 'sin tecnologías elegidas'}
          </span>
        </div>
        <div className="tile">
          <span className="tile-label">{reading.city ? reading.city.name : 'Ciudad'}</span>
          <span className="tile-value">{reading.city ? reading.city.offers.toLocaleString('es-ES') : '—'}</span>
          <span className="tile-foot">
            {reading.city
              ? `ofertas en 12 meses${reading.city.median != null ? ` · mediana ${fmtEur(reading.city.median)}` : ''}`
              : form.city
                ? 'el informe no separa esta ciudad'
                : 'sin ciudad indicada'}
          </span>
        </div>
      </div>
      {reading.suggestions.length > 0 && (
        <section className="detail-section-card">
          <h3>
            <Icon name="star" /> Lo que más mejoraría el perfil
          </h3>
          <ol className="advice-list">
            {reading.suggestions.map((s) => (
              <li key={s.id}>
                <b>{s.title}.</b> {s.detail}
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

function RolesSection({ data, role }: { data: MarketData; role: string | null }) {
  const rows = rolesBoard(data);
  return (
    <Section
      icon="briefcase"
      title="Qué roles se buscan"
      intro="Ofertas frente a talento de cada rol. A la derecha, más ofertas que gente para cubrirlas; a la izquierda, más gente que ofertas. Y la mediana que se ofrece."
    >
      <ul className="board" aria-label="Tensión por rol">
        {rows.map((r) => (
          <li key={r.role} className={r.role === role ? 'yours' : ''}>
            <span className="board-name">
              {r.role}
              {r.role === role && <em className="you-tag">perfil</em>}
            </span>
            <TensionBar t={r.tension} verdict={r.verdict} />
            <span className="board-value num">{fmtX(r.tension)}</span>
            <span className="board-extra num muted">{r.offerMedian != null ? fmtEur(r.offerMedian) : ''}</span>
          </li>
        ))}
      </ul>
      <p className="small muted">Tensión = % de ofertas ÷ % de talento. 1,0× es equilibrio.</p>
    </Section>
  );
}

function TechRow({ t, mine }: { t: TechReading; mine: boolean }) {
  return (
    <li className={mine ? 'yours' : ''}>
      <span className="board-name">
        {t.name}
        {mine && <em className="you-tag">perfil</em>}
      </span>
      <TensionBar t={t.tension} verdict={t.verdict} />
      <span className="board-value num">{fmtX(t.tension)}</span>
      <span className="board-extra num muted">
        {t.offersPct == null ? 'las ofertas no la separan' : `${fmtPct(t.offersPct, 0)} ofertas`}
        {t.offersPct != null && t.talentPct == null && ' · sin dato de talento'}
        {t.trendPts != null && ` · ${t.trendPts >= 0 ? '+' : '−'}${Math.abs(t.trendPts).toLocaleString('es-ES')} pt`}
      </span>
    </li>
  );
}

function StackSection({ data, reading }: { data: MarketData; reading: MarketReading }) {
  const mine = new Set(reading.stack.map((t) => t.name));
  const yours = [...reading.stack].sort((a, b) => (b.tension ?? -1) - (a.tension ?? -1));
  const missing = techCatalog(data)
    .filter((t) => !mine.has(t.name) && t.verdict === 'tension')
    .sort((a, b) => (b.offersPct ?? 0) - (a.offersPct ?? 0))
    .slice(0, 6);
  return (
    <Section
      icon="trending-up"
      title="Stack frente a lo que se pide"
      intro="Para cada tecnología: tensión (ofertas ÷ talento), % de ofertas que la piden y puntos ganados o perdidos en un año."
    >
      {yours.length ? (
        <ul className="board" aria-label="Tecnologías del perfil">
          {yours.map((t) => (
            <TechRow key={t.name} t={t} mine />
          ))}
        </ul>
      ) : (
        <p className="note">
          <Icon name="info" size={14} /> No se han deducido tecnologías: se pueden añadir en «Perfil para el mercado».
        </p>
      )}
      {missing.length > 0 && (
        <>
          <h4 className="board-subtitle">Se piden más de lo que hay y no figuran en el perfil</h4>
          <ul className="board" aria-label="Tecnologías con tensión que no figuran en el perfil">
            {missing.map((t) => (
              <TechRow key={t.name} t={t} mine={false} />
            ))}
          </ul>
        </>
      )}
    </Section>
  );
}

function TrendsSection({ data, stack }: { data: MarketData; stack: string[] }) {
  const mine = new Set(stack.map(canonicalTech));
  const rows = [...data.offers.skills].sort((a, b) => b[2] - a[2]).slice(0, 8);
  const max = Math.max(...rows.map((r) => r[2]), 1);
  return (
    <Section icon="trending-up" title="Lo que más crece en las ofertas" intro="Puntos de % de ofertas ganados en un año.">
      <ul className="band-chart" aria-label="Habilidades que más crecen en las ofertas">
        {rows.map(([n, , trend]) => (
          <li key={n} className={mine.has(canonicalTech(n)) ? 'top' : ''}>
            <span className="band-name">{canonicalTech(n)}</span>
            <span className="band-track">
              <span className="band-fill" style={{ width: `${(trend / max) * 100}%` }} />
            </span>
            <span className="band-value num">+{trend.toLocaleString('es-ES')}</span>
          </li>
        ))}
      </ul>
      <p className="small muted">En negrita, las que ya figuran en el perfil. Cifra a la derecha: puntos ganados; hoy la piden {rows.map(([n, o]) => `${canonicalTech(n)} ${fmtPct(o, 0)}`).slice(0, 3).join(', ')}…</p>
    </Section>
  );
}

function CitiesSection({ data, city }: { data: MarketData; city: string | null }) {
  const rows = data.offers.cities.slice(0, 10);
  const max = rows[0]?.[1] ?? 1;
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  return (
    <Section icon="map-pin" title="Dónde están las ofertas" intro="Ofertas tech de los últimos 12 meses por ciudad y su mediana ofertada.">
      <ul className="band-chart wide" aria-label="Ofertas por ciudad">
        {rows.map(([c, n, med]) => (
          <li key={c} className={city && norm(c) === norm(city) ? 'top' : ''}>
            <span className="band-name">{c}</span>
            <span className="band-track">
              <span className="band-fill" style={{ width: `${(n / max) * 100}%` }} />
            </span>
            <span className="band-value num">
              {n.toLocaleString('es-ES')} <span className="muted">· {fmtEur(med)}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="small muted">El 67 % de las ofertas permite remoto o híbrido: la ciudad pesa menos de lo que parece.</p>
    </Section>
  );
}

function WorkSection({ reading }: { reading: MarketReading }) {
  const english = reading.english;
  const mod = reading.modality;
  return (
    <Section icon="languages" title="Inglés y modalidad">
      <p className="small">
        El <b className="num">{fmtPct(english.writtenInEnglishPct)}</b> de las ofertas está escrita en inglés y otro{' '}
        <b className="num">{fmtPct(english.asksEnglishPct)}</b> lo pide; solo el <b className="num">{fmtPct(english.noEnglishPct)}</b> no lo menciona.
        Medianas: <b className="num">{fmtEur(english.medians[1])}</b> si piden inglés, <b className="num">{fmtEur(english.medians[2])}</b> si no.
        {english.level != null && <> Nivel de inglés: {ENGLISH_LABELS[english.level]}.</>}
      </p>
      {reading.salary?.englishAsk != null && (
        <p className="small">
          Con ese nivel y esa experiencia, el talento pide de mediana <b className="num">{fmtEur(reading.salary.englishAsk)}</b>.
        </p>
      )}
      <div className="mod-grid">
        {(['remote', 'hybrid', 'onsite'] as Modality[]).map((m) => (
          <div key={m} className={`mod-cell ${mod.yours === m ? 'yours' : ''}`}>
            <span className="mod-name">{MODALITY_LABELS[m]}</span>
            <span className="num">
              {fmtPct(mod.talentPrefPct[m])} lo prefiere · {fmtPct(mod.offersPct[m], 0)} lo ofrece
            </span>
            <span className="num muted">mediana {fmtEur(mod.offersMedian[m])}</span>
          </div>
        ))}
      </div>
    </Section>
  );
}

function ExperienceSection({ reading }: { reading: MarketReading }) {
  const e = reading.experience;
  if (!e) return null;
  return (
    <Section icon="user-round" title={`Experiencia: ${EXP_LABELS[e.bucket].toLowerCase()}`}>
      <PairBars talent={e.talentPct} offers={e.offersPct} />
      <p className="small">
        De las ofertas que piden años, el <b className="num">{fmtPct(e.offersPct)}</b> pide ese tramo. Equivale a nivel «{e.levelName}», con mediana
        ofertada de <b className="num">{fmtEur(e.levelMedian)}</b>.
      </p>
    </Section>
  );
}

export function MarketReadingView({
  data,
  reading,
  form,
  onExp,
}: {
  data: MarketData;
  reading: MarketReading;
  form: MarketForm;
  onExp: (b: ExpBucket) => void;
}) {
  return (
    <>
      <MarketSummary reading={reading} form={form} onExp={onExp} />
      <RolesSection data={data} role={form.role} />
      <StackSection data={data} reading={reading} />
      <ExperienceSection reading={reading} />
      <TrendsSection data={data} stack={form.stack} />
      <CitiesSection data={data} city={form.city || null} />
      <WorkSection reading={reading} />
    </>
  );
}
