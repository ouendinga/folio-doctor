'use client';

import {
  EXP_BUCKETS,
  EXP_LABELS,
  ENGLISH_LABELS,
  MODALITY_LABELS,
  techCatalog,
  type MarketData,
  type MarketReading,
  type Modality,
  type ExpBucket,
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
  const canon = (n: string) => ({ NodeJS: 'Node.js', 'Microsoft Azure': 'Azure', 'Angular2+': 'Angular' })[n] ?? n;
  const groups: [string, string[]][] = Object.entries(data.talent.techByArea).map(([area, rows]) => [area, rows.map(([n]) => canon(n))]);
  const seen = new Set(groups.flatMap(([, g]) => g));
  const extra = techCatalog(data)
    .map((t) => t.name)
    .filter((n) => !seen.has(n));
  groups.push(['Más en las ofertas', extra]);
  return groups;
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
      <h3>
        <Icon name="user-round" /> Tu lectura automática
      </h3>
      <p className="muted small">
        Relleno lo que he podido deducir de tu web y tu GitHub. Si algo no cuadra, cámbialo: la lectura se recalcula al momento y nada
        de esto se envía a ningún sitio.
      </p>
      <div className="form-grid">
        <label className="field">
          <span>Rol</span>
          <select value={form.role ?? ''} onChange={(e) => set('role', e.target.value || null)}>
            <option value="">Elige tu rol</option>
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
            <option value="">Elige tu experiencia</option>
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
          <span>Modalidad que tienes</span>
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
      <details className="stack-picker">
        <summary className="field-title">
          <span>
            Tu stack: <b>{form.stack.length ? form.stack.join(', ') : 'ninguna tecnología'}</b>
          </span>
          {hint('stack')}
          <span className="summary-action">Cambiar</span>
        </summary>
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

function Factor({ title, you, children, tag }: { title: string; you: string; children: React.ReactNode; tag?: React.ReactNode }) {
  return (
    <div className="factor">
      <div className="factor-head">
        <div>
          <span className="factor-title">{title}</span>
          <span className="factor-you">{you}</span>
        </div>
        {tag}
      </div>
      <div className="factor-body">{children}</div>
    </div>
  );
}

export function MarketReadingView({ reading, form }: { reading: MarketReading; form: MarketForm }) {
  const r = reading;
  const english = r.english;
  const mod = r.modality;
  return (
    <section className="detail-section-card">
      <h3>
        <Icon name="trending-up" /> Tu lugar en el mercado
      </h3>
      <div className="legend" aria-hidden="true">
        <span>
          <i className="sw talent" /> Talento: % de la comunidad Manfred
        </span>
        <span>
          <i className="sw offers" /> Ofertas: % de las ofertas tech (12 meses)
        </span>
      </div>

      <Factor title="Tu rol" you={r.role.name} tag={<VerdictTag verdict={r.role.verdict} ratio={r.role.tension} />}>
        {r.role.offerRole ? (
          <>
            <PairBars talent={r.role.talentPct} offers={r.role.offersPct} />
            {r.role.offerMedian != null && (
              <p>
                Mediana de las ofertas con salario para {r.role.offerRole}: <b className="num">{fmtEur(r.role.offerMedian)}</b> (2026, todos los
                niveles).
              </p>
            )}
          </>
        ) : (
          <p>Las ofertas no separan este rol: no hay tensión que calcular, y no me la invento.</p>
        )}
      </Factor>

      <Factor title="Tu experiencia" you={EXP_LABELS[r.experience.bucket]}>
        <PairBars talent={r.experience.talentPct} offers={r.experience.offersPct} />
        <p>
          De las ofertas que piden años, el <b className="num">{fmtPct(r.experience.offersPct)}</b> pide tu tramo. Equivale a nivel «
          {r.experience.levelName}», con mediana ofertada de <b className="num">{fmtEur(r.experience.levelMedian)}</b>.
        </p>
      </Factor>

      <Factor title="Tu inglés" you={english.level != null ? ENGLISH_LABELS[english.level] : 'Sin indicar'}>
        <p>
          El <b className="num">{fmtPct(english.writtenInEnglishPct)}</b> de las ofertas está escrita en inglés y otro{' '}
          <b className="num">{fmtPct(english.asksEnglishPct)}</b> lo pide; solo el <b className="num">{fmtPct(english.noEnglishPct)}</b> no lo
          menciona. Medianas: <b className="num">{fmtEur(english.medians[1])}</b> si piden inglés, <b className="num">{fmtEur(english.medians[2])}</b> si
          no.
        </p>
        {r.salary.englishAsk != null && (
          <p>
            Con tu nivel y tu experiencia, el talento pide de mediana <b className="num">{fmtEur(r.salary.englishAsk)}</b>.
          </p>
        )}
      </Factor>

      <Factor title="Modalidad" you={mod.yours ? MODALITY_LABELS[mod.yours] : 'Sin indicar'}>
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
      </Factor>

      <Factor title="Tu ciudad" you={form.city || 'Sin indicar'}>
        {r.city ? (
          <p>
            En {r.city.name} se publicaron <b className="num">{r.city.offers.toLocaleString('es-ES')}</b> ofertas tech en los últimos 12 meses
            {r.city.median != null ? (
              <>
                , con mediana de <b className="num">{fmtEur(r.city.median)}</b>.
              </>
            ) : (
              '; el informe no da mediana para tan pocas ofertas con salario.'
            )}
          </p>
        ) : (
          <p>{form.city ? 'El informe no separa esta ciudad.' : 'Indica tu ciudad para ver cuántas ofertas hay.'} El 67 % de las ofertas permite remoto o híbrido.</p>
        )}
      </Factor>

      <Factor title="Tu stack" you={`${form.stack.length} tecnología${form.stack.length === 1 ? '' : 's'}`}>
        {r.stack.length ? (
          <ul className="stack-list">
            {r.stack.map((t) => (
              <li key={t.name}>
                <div className="factor-head">
                  <span className="factor-you">{t.name}</span>
                  <VerdictTag verdict={t.verdict} ratio={t.tension} />
                </div>
                <PairBars talent={t.talentPct} offers={t.offersPct} />
                {t.soPct != null && (
                  <p className="small">
                    En Stack Overflow, la usa el <b className="num">{fmtPct(t.soPct)}</b> de quien responde desde España.
                  </p>
                )}
                {t.trendPts != null && (
                  <p className="small">
                    {t.trendPts >= 0 ? 'Gana' : 'Pierde'} <b className="num">{Math.abs(t.trendPts).toLocaleString('es-ES')}</b> puntos en las
                    ofertas en un año.
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p>Elige tus tecnologías arriba para medirlas.</p>
        )}
      </Factor>
    </section>
  );
}
