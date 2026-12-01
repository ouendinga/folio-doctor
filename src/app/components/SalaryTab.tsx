'use client';

import { useState } from 'react';
import { EXP_LABELS, roleLadder, roleOfferTrend, type ExpBucket, type MarketData, type MarketReading, type OfficialReading } from '@/lib/market';
import { fmtEur, fmtPct, parseSalary } from '@/lib/format';
import { Icon } from './Icon';
import { ExpPicker, type MarketForm } from './MarketTab';

// Escala común para la tira de percentiles: de 15.000 € al mayor de P90 y el salario comparado.
function scale(values: number[]) {
  const lo = 15000;
  const hi = Math.max(...values) * 1.08;
  return (v: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
}

function PercentileStrip({ q, yours }: { q: number[]; yours: number | null }) {
  const x = scale([...q, yours ?? 0]);
  return (
    <figure className="pct-strip">
      <div className="pct-track" role="img" aria-label={`P10 ${fmtEur(q[0])}, P25 ${fmtEur(q[1])}, mediana ${fmtEur(q[2])}, P75 ${fmtEur(q[3])}, P90 ${fmtEur(q[4])}${yours ? `; salario comparado ${fmtEur(yours)}` : ''}`}>
        <span className="pct-wide" style={{ left: `${x(q[0])}%`, width: `${x(q[4]) - x(q[0])}%` }} />
        <span className="pct-core" style={{ left: `${x(q[1])}%`, width: `${x(q[3]) - x(q[1])}%` }} />
        <span className="pct-median" style={{ left: `${x(q[2])}%` }} />
        {yours != null && (
          <span className="pct-you" style={{ left: `${x(yours)}%` }}>
            <em>Salario</em>
          </span>
        )}
      </div>
      <div className="pct-scale num">
        <span>
          P10<b>{fmtEur(q[0])}</b>
        </span>
        <span>
          Mediana<b>{fmtEur(q[2])}</b>
        </span>
        <span>
          P90<b>{fmtEur(q[4])}</b>
        </span>
      </div>
      <figcaption className="small muted">
        Franja oscura: del percentil 25 al 75 ({fmtEur(q[1])} a {fmtEur(q[3])}). Línea: la mediana de lo que se cobra hoy.
      </figcaption>
    </figure>
  );
}

function SecondOpinionCard({ reading }: { reading: MarketReading }) {
  const so = reading.secondOpinion!;
  const c = so.cell;
  const manfred = reading.salary?.earn?.[2] ?? null;
  const who = reading.role && reading.experience ? EXP_LABELS[reading.experience.bucket].toLowerCase() : '';
  const diff = manfred ? Math.round(((c.p50 - manfred) / manfred) * 100) : null;
  return (
    <section className="detail-section-card">
      <h3>
        <Icon name="quote" /> Segunda opinión
      </h3>
      <p className="small muted">
        Encuesta de <a href={so.url} target="_blank" rel="noopener noreferrer">Stack Overflow 2025</a>, solo quien responde desde España (licencia{' '}
        <a href={so.licenseUrl} target="_blank" rel="noopener noreferrer">ODbL 1.0</a>). Es otra muestra, más pequeña e internacional: sirve para
        contrastar, no para afinar.
      </p>
      <div className="stat-tiles">
        <div className="tile">
          <span className="tile-label">{so.scope === 'rol' ? `${reading.role?.name}, ${who}` : `Todos los perfiles, ${who}`}</span>
          <span className="tile-value num">{fmtEur(c.p50)}</span>
          <span className="tile-foot">
            mediana · P25 {fmtEur(c.p25)} – P75 {fmtEur(c.p75)} · {c.n} respuestas
          </span>
        </div>
        {manfred != null && diff != null && (
          <div className="tile">
            <span className="tile-label">Frente a Manfred (lo que se cobra)</span>
            <span className="tile-value num">
              {diff > 0 ? '+' : ''}
              {diff} %
            </span>
            <span className="tile-foot">mediana de Manfred: {fmtEur(manfred)}</span>
          </div>
        )}
      </div>
      {(so.small || so.scope === 'todos') && (
        <p className="note">
          <Icon name="info" size={14} />
          {so.scope === 'todos' ? 'No hay respuestas suficientes de ese rol: se compara con todos los perfiles de esa experiencia. ' : ''}
          {so.small ? `Solo ${c.n} respuestas: tómalo como orientación.` : ''}
        </p>
      )}
    </section>
  );
}

function OfficialCard({ off, salary }: { off: OfficialReading; salary: number | null }) {
  const { ine, europe } = off;
  return (
    <section className="detail-section-card">
      <h3>
        <Icon name="briefcase" /> Referencia oficial
      </h3>
      <p className="small muted">
        <a href={ine.url} target="_blank" rel="noopener noreferrer">INE, Encuesta de Estructura Salarial {ine.year}</a>: ganancia bruta anual de toda
        la plantilla asalariada de «{ine.occupation.toLowerCase()}», también consultoras y pymes. No separa rol ni experiencia y llega con años de
        retraso: sirve para situar el salario, no para afinar. Elaboración propia con datos extraídos del sitio web del INE: www.ine.es (
        <a href={ine.licenseUrl} target="_blank" rel="noopener noreferrer">CC BY 4.0</a>).
      </p>
      <div className="stat-tiles">
        <div className="tile">
          <span className="tile-label">Profesionales TIC en España</span>
          <span className="tile-value num">{fmtEur(ine.quantiles[2])}</span>
          <span className="tile-foot">mediana · media {fmtEur(ine.mean)}</span>
        </div>
        <div className="tile">
          <span className="tile-label">Todas las ocupaciones</span>
          <span className="tile-value num">{fmtEur(ine.allMedian)}</span>
          <span className="tile-foot">mediana en España</span>
        </div>
        <div className="tile">
          <span className="tile-label">España frente a la UE-27</span>
          <span className="tile-value num">
            {europe.gapPct > 0 ? '+' : ''}
            {europe.gapPct} %
          </span>
          <span className="tile-foot">
            {fmtEur(europe.spain)} frente a {fmtEur(europe.eu27)} · puesto {europe.rank} de {europe.of}
          </span>
        </div>
      </div>
      <PercentileStrip q={ine.quantiles} yours={salary} />
      {ine.yours && (
        <p className="verdict-line">
          {ine.yours.outside === 'below'
            ? 'Por debajo del 90 % de los profesionales TIC en España (2022).'
            : ine.yours.outside === 'above'
              ? 'Por encima del 90 % de los profesionales TIC en España (2022).'
              : `Por encima del ${ine.yours.p} % de los profesionales TIC en España (2022).`}
        </p>
      )}
      <p className="small muted">
        Europa: <a href={europe.url} target="_blank" rel="noopener noreferrer">Eurostat, Structure of Earnings Survey {europe.year}</a>, media de
        los profesionales del sector de información y comunicaciones (empresas de 10 o más personas). Eurostat no publica el grupo TIC por separado:
        es una aproximación. Reutilización autorizada citando la fuente (
        <a href={europe.licenseUrl} target="_blank" rel="noopener noreferrer">aviso de Eurostat</a>).
      </p>
    </section>
  );
}

// El rol en los cuatro tramos, con una escala común: se ve de un vistazo cuánto
// sube con los años y dónde está su tramo, aunque la web no diga cuántos años tiene.
function LadderSection({ data, role, exp, onExp }: { data: MarketData; role: string; exp: ExpBucket | null; onExp: (b: ExpBucket) => void }) {
  const steps = roleLadder(data, role);
  const all = steps.flatMap((s) => [...(s.earn ?? []), s.askMedian.value ?? 0, s.levelMedian]);
  const x = scale(all);
  return (
    <section className="detail-section-card">
      <h3>
        <Icon name="wallet" /> {role} según la experiencia
      </h3>
      <p className="small muted">
        Barra: lo que cobra hoy el talento de Manfred con ese rol (oscuro, del percentil 25 al 75; línea, la mediana). Punto azul: lo que pide para
        cambiar de trabajo. Rombo naranja: la mediana que ofrecen las empresas a ese nivel (todas las ofertas, sin separar rol). Tocar un tramo lo selecciona.
      </p>
      <ul className="ladder">
        {steps.map((s) => (
          <li key={s.bucket} className={s.bucket === exp ? 'yours' : ''}>
            <button type="button" className="ladder-name" aria-pressed={s.bucket === exp} onClick={() => onExp(s.bucket)}>
              {EXP_LABELS[s.bucket]}
              {s.bucket === exp && <em className="you-tag">perfil</em>}
            </button>
            <span className="ladder-track" role="img" aria-label={`${EXP_LABELS[s.bucket]}: ${s.earn ? `cobra de ${fmtEur(s.earn[1])} a ${fmtEur(s.earn[3])}, mediana ${fmtEur(s.earn[2])}` : 'sin percentiles'}; pide ${fmtEur(s.askMedian.value)}; se ofrece ${fmtEur(s.levelMedian)}`}>
              {s.earn && (
                <>
                  <span className="pct-core" style={{ left: `${x(s.earn[1])}%`, width: `${x(s.earn[3]) - x(s.earn[1])}%` }} />
                  <span className="pct-median" style={{ left: `${x(s.earn[2])}%` }} />
                </>
              )}
              {s.askMedian.value != null && <span className="ladder-ask" style={{ left: `${x(s.askMedian.value)}%` }} />}
              <span className="ladder-offer" style={{ left: `${x(s.levelMedian)}%` }} />
            </span>
            <span className="ladder-values num">
              <b>{s.earn ? fmtEur(s.earn[2]) : 'muestra pequeña'}</b>
              <span className="muted">
                pide {s.askMedian.value == null ? '—' : `${s.askMedian.openTop ? '+' : ''}${fmtEur(s.askMedian.value)}`} · ofertas {fmtEur(s.levelMedian)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TrendSection({ data, role }: { data: MarketData; role: string }) {
  const t = roleOfferTrend(data, role);
  if (!t) return null;
  const max = Math.max(...t.medians);
  const first = t.medians[0];
  const last = t.medians[t.medians.length - 1];
  const diff = Math.round(((last - first) / first) * 100);
  return (
    <section className="detail-section-card">
      <h3>
        <Icon name="trending-up" /> Lo que se ofrece a {t.offerRole}, año a año
      </h3>
      <ul className="band-chart wide" aria-label="Mediana ofertada por año">
        {t.years.map((y, i) => (
          <li key={y} className={i === t.years.length - 1 ? 'top' : ''}>
            <span className="band-name num">{y.replace('*', '')}</span>
            <span className="band-track">
              <span className="band-fill" style={{ width: `${(t.medians[i] / max) * 100}%` }} />
            </span>
            <span className="band-value num">{fmtEur(t.medians[i])}</span>
          </li>
        ))}
      </ul>
      <p className="small">
        De {t.years[0]} a {t.years[t.years.length - 1].replace('*', '')}: <b className="num">{diff > 0 ? '+' : ''}{diff} %</b> en la mediana de las
        ofertas con salario. {t.years[t.years.length - 1].includes('*') && <span className="muted">El último año aún no ha acabado.</span>}
      </p>
    </section>
  );
}

function SizeSection({ data }: { data: MarketData }) {
  const rows = data.offers.size.filter(([n]) => n !== 'Sin dato');
  const max = Math.max(...rows.map((r) => r[2]));
  return (
    <section className="detail-section-card">
      <h3>
        <Icon name="briefcase" /> Lo que cambia el tamaño de la empresa
      </h3>
      <ul className="band-chart wide" aria-label="Mediana ofertada por tamaño de empresa">
        {rows.map(([n, offers, med]) => (
          <li key={n}>
            <span className="band-name">{n}</span>
            <span className="band-track">
              <span className="band-fill" style={{ width: `${(med / max) * 100}%` }} />
            </span>
            <span className="band-value num">
              {fmtEur(med)} <span className="muted">· {offers.toLocaleString('es-ES')} ofertas</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="small muted">Mediana de las ofertas con salario, por número de personas en la empresa.</p>
    </section>
  );
}

export function SalaryTab({
  data,
  reading,
  form,
  onExp,
  onRole,
  official,
  salary,
  setSalary,
}: {
  data: MarketData;
  reading: MarketReading;
  form: MarketForm;
  onExp: (b: ExpBucket) => void;
  onRole: () => void;
  official: OfficialReading | null;
  salary: number | null;
  setSalary: (n: number | null) => void;
}) {
  const [raw, setRaw] = useState(salary ? String(salary) : '');
  const s = reading.salary;
  const yours = s?.yours;
  const role = reading.role?.name ?? null;

  return (
    <div className="tab-panel-inner">
      <div className="panel-intro">
        <div>
          <h2>{role ? `Cuánto cobra ${role}` : 'Cuánto se cobra en tech'}</h2>
          <p>
            {role
              ? 'La casilla es rol + experiencia: la comparación vale con ella, no con «la media del mercado».'
              : 'Con el rol elegido en Mercado aparece la casilla; mientras, lo que sirve para cualquiera.'}
          </p>
        </div>
      </div>

      {!role && (
        <button type="button" className="action-btn" onClick={onRole}>
          <Icon name="arrow-left" size={16} /> Elegir rol en Mercado
        </button>
      )}

      {role && <LadderSection data={data} role={role} exp={form.exp} onExp={onExp} />}

      {s && reading.experience && (
        <div className="stat-tiles">
          <div className="tile">
            <span className="tile-label">Lo que se cobra hoy (mediana)</span>
            <span className="tile-value num">{s.earn ? fmtEur(s.earn[2]) : '—'}</span>
            <span className="tile-foot">talento de su casilla</span>
          </div>
          <div className="tile">
            <span className="tile-label">Lo que se pide para cambiar</span>
            <span className="tile-value num">{s.askMedian.value == null ? '—' : s.askMedian.openTop ? `más de ${fmtEur(s.askMedian.value)}` : fmtEur(s.askMedian.value)}</span>
            <span className="tile-foot">mediana estimada en las franjas</span>
          </div>
          <div className="tile">
            <span className="tile-label">Ofertas de su nivel</span>
            <span className="tile-value num">{fmtEur(reading.experience.levelMedian)}</span>
            <span className="tile-foot">mediana, nivel «{reading.experience.levelName}»</span>
          </div>
          {reading.role?.offerMedian != null && (
            <div className="tile">
              <span className="tile-label">Ofertas de su rol</span>
              <span className="tile-value num">{fmtEur(reading.role.offerMedian)}</span>
              <span className="tile-foot">mediana, todos los niveles</span>
            </div>
          )}
        </div>
      )}

      <section className="detail-section-card">
        <h3>
          <Icon name="wallet" /> Salario frente a la casilla
        </h3>
        <label className="field salary-field">
          <span>Salario bruto anual a comparar (opcional)</span>
          <input
            inputMode="decimal"
            placeholder="p. ej. 42.000 o 42k"
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value);
              setSalary(parseSalary(e.target.value));
            }}
          />
          <span className="field-hint">
            <Icon name="lock" size={12} /> Se calcula en el navegador: no se envía ni se guarda.
          </span>
        </label>
        {raw && !salary && <p className="note">Cifra no válida: probar con un formato como 42000, 42.000 o 42k.</p>}
        {!s ? (
          role ? (
            <div className="ask-card">
              <p>
                <b>Faltan los años de experiencia.</b> Con el tramo se sitúa el salario frente a quien tiene ese rol y esa experiencia.
              </p>
              <ExpPicker value={form.exp} onPick={onExp} />
            </div>
          ) : (
            <p className="note">
              <Icon name="info" size={14} /> Sin rol no hay casilla: abajo, la referencia oficial para cualquier profesional TIC.
            </p>
          )
        ) : s.earn ? (
          <>
            <PercentileStrip q={s.earn} yours={yours?.value ?? null} />
            {yours?.percentile && (
              <p className="verdict-line">
                {yours.percentile.outside === 'below'
                  ? 'Ese salario está por debajo del 90 % de los perfiles como este.'
                  : yours.percentile.outside === 'above'
                    ? 'Ese salario está por encima del 90 % de los perfiles como este.'
                    : `Ese salario está por encima del ${yours.percentile.p} % de los perfiles como este.`}
              </p>
            )}
          </>
        ) : (
          <p className="note">
            <Icon name="info" size={14} /> Manfred no da percentiles para ese rol con tan poca experiencia: la muestra es pequeña.
          </p>
        )}
      </section>

      {s && s.askPcts.length > 0 && (
        <section className="detail-section-card">
          <h3>
            <Icon name="briefcase" /> Cuánto pide su casilla para cambiar de trabajo
          </h3>
          <ul className="band-chart" aria-label="Porcentaje del talento que pide cada franja salarial">
            {s.bands.map((b, i) => (
              <li key={b} className={i === s.mostCommonBand ? 'top' : ''}>
                <span className="band-name num">{b}</span>
                <span className="band-track">
                  <span className="band-fill" style={{ width: `${s.askPcts[i]}%` }} />
                </span>
                <span className="band-value num">{fmtPct(s.askPcts[i])}</span>
              </li>
            ))}
          </ul>
          <p className="small">
            La franja más habitual es <b className="num">{s.bands[s.mostCommonBand]} €</b>; el <b className="num">{fmtPct(s.askOver50kPct)}</b> pide
            más de 50.000 €.
          </p>
        </section>
      )}

      {reading.secondOpinion && <SecondOpinionCard reading={reading} />}

      {role && <TrendSection data={data} role={role} />}

      <section className="detail-section-card">
        <h3>
          <Icon name="trending-up" /> Lo que cambia el tipo de empresa
        </h3>
        <p className="small muted">
          Salario base orientativo de un perfil <b>senior</b> según el tipo de empresa (análisis hexamodal de Manfred). No está ajustado a la
          experiencia: es la referencia para saber en qué liga se juega.
        </p>
        <div className="tier-list">
          {reading.tiers.map((t) => (
            <div key={t.tier} className="tier-row">
              <span className="tier-name">
                <b className="num">{t.tier}</b> {t.name}
              </span>
              <span className="num">
                {fmtEur(t.lo)} – {fmtEur(t.hi)} <span className="muted">· típico {fmtEur(t.mid)}</span>
                {t.withVariable && (
                  <span className="muted">
                    {' '}
                    · con variable {fmtEur(t.withVariable[0])} – {fmtEur(t.withVariable[1])}
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      </section>

      <SizeSection data={data} />

      {official && <OfficialCard off={official} salary={salary} />}
    </div>
  );
}
