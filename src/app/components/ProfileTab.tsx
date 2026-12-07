'use client';

import type { CheckStatus, ProfileCheck, ProfileReport } from '@/lib/types';
import { Icon, type IconName } from './Icon';

const STATUS: Record<CheckStatus, { icon: IconName; label: string }> = {
  ok: { icon: 'circle-check', label: 'Bien' },
  warn: { icon: 'triangle-alert', label: 'Mejorable' },
  fail: { icon: 'circle-x', label: 'Falta' },
  skip: { icon: 'circle-minus', label: 'Sin comprobar' },
};

export function StatusTag({ status }: { status: CheckStatus }) {
  const s = STATUS[status];
  return (
    <span className={`status-tag ${status}`}>
      <Icon name={s.icon} size={14} />
      {s.label}
    </span>
  );
}

function CheckList({ checks }: { checks: ProfileCheck[] }) {
  return (
    <ul className="check-list">
      {checks.map((c) => (
        <li key={c.id} className={`check-item ${c.status}`}>
          <div className="check-head">
            <span className="check-label">{c.label}</span>
            <StatusTag status={c.status} />
          </div>
          <p className="check-detail">{c.detail}</p>
          {c.fix && <p className="check-fix">{c.fix}</p>}
        </li>
      ))}
    </ul>
  );
}

const SOURCE_LABEL = { web: 'de la web', github: 'del GitHub', reglas: 'por reglas, de la web' } as const;

function Evidence({ label, value, evidence, source }: { label: string; value: string | null; evidence: string | null; source: keyof typeof SOURCE_LABEL | null }) {
  return (
    <div className="evidence-row">
      <span className="evidence-label">{label}</span>
      {value ? (
        <span className="evidence-value">
          {value}
          {source && <span className="evidence-source">{SOURCE_LABEL[source]}</span>}
          {evidence && (
            <q className="evidence-quote" title="Cita literal">
              {evidence}
            </q>
          )}
        </span>
      ) : (
        <span className="evidence-value muted">No se deduce</span>
      )}
    </div>
  );
}

export function ProfileTab({ profile }: { profile: ProfileReport }) {
  const { inferred, github, checks, score } = profile;
  const webChecks = checks.filter((c) => c.area === 'web');
  const ghChecks = checks.filter((c) => c.area === 'github');
  const run = checks.filter((c) => c.status !== 'skip');
  const passed = run.filter((c) => c.status === 'ok').length;
  const years = inferred.years.value;

  return (
    <div className="tab-panel-inner">
      <div className="panel-intro">
        <div>
          <h2>Perfil profesional</h2>
          <p>
            Lo que ve quien evalúa el portafolio después del titular: si se entiende a qué se dedica la persona, si hay proyectos que
            enseñar y si su GitHub lo respalda. Son comprobaciones con regla fija; la IA solo propone datos y cada uno lleva su cita.
          </p>
        </div>
        <div className="mini-score">
          <span className="mini-score-value">{score ?? '—'}</span>
          <span className="mini-score-label">
            Salud del perfil
            <br />
            {run.length ? `${passed} de ${run.length} bien` : 'sin datos'}
          </span>
        </div>
      </div>

      <section className="detail-section-card">
        <h3>
          <Icon name="quote" /> Lo que se deduce de la página
        </h3>
        <div className="evidence-list">
          <Evidence label="Nombre" {...inferred.name} />
          <Evidence label="Rol" {...inferred.role} />
          <Evidence label="Experiencia" value={years != null ? (years === 0 ? 'menos de 1 año' : `${years} año${years === 1 ? '' : 's'}`) : null} evidence={inferred.years.evidence} source={inferred.years.source} />
          <Evidence label="Ciudad" {...inferred.city} />
          <Evidence
            label="Inglés"
            value={inferred.english.value != null ? ['Básico', 'Intermedio', 'Avanzado (C1)', 'Nativo o bilingüe'][inferred.english.value] : null}
            evidence={inferred.english.evidence}
            source={inferred.english.source}
          />
          <div className="evidence-row">
            <span className="evidence-label">Stack</span>
            <span className="evidence-value">
              {inferred.stack.length ? (
                <span className="chip-row">
                  {inferred.stack.map((s) => (
                    <span key={s.name} className={`chip ${s.source}`} title={SOURCE_LABEL[s.source]}>
                      {s.name}
                    </span>
                  ))}
                </span>
              ) : (
                <span className="muted">No se detecta ninguna tecnología</span>
              )}
            </span>
          </div>
        </div>
        {inferred.llm !== 'ok' && (
          <p className="note">
            <Icon name="info" size={14} /> El modelo de lenguaje no respondió: el rol sale de reglas sobre el texto de la web y el resto queda
            para rellenarlo a mano en «Mercado».
          </p>
        )}
      </section>

      <section className="detail-section-card">
        <h3>
          <Icon name="globe" /> La web como carta de presentación
        </h3>
        <CheckList checks={webChecks} />
      </section>

      <section className="detail-section-card">
        <h3>
          <Icon name="github" /> GitHub {github.username && <span className="muted">@{github.username}</span>}
        </h3>
        {github.status === 'ok' && github.repos && github.profile ? (
          <>
            <div className="stat-row">
              <div className="stat">
                <span className="stat-value">{github.repos.own}</span>
                <span className="stat-label">repos propios</span>
              </div>
              <div className="stat">
                <span className="stat-value">{github.repos.totalStars}</span>
                <span className="stat-label">estrellas</span>
              </div>
              <div className="stat">
                <span className="stat-value">{github.repos.activeLast90d}</span>
                <span className="stat-label">activos en 90 días</span>
              </div>
              <div className="stat">
                <span className="stat-value">{new Date(github.profile.createdAt).getFullYear()}</span>
                <span className="stat-label">cuenta desde</span>
              </div>
            </div>
            <CheckList checks={ghChecks} />
            {github.repos.top.length > 0 && (
              <>
                <h4 className="sub-heading">Repos destacados</h4>
                <ul className="repo-list">
                  {github.repos.top.map((r) => (
                    <li key={r.name} className="repo-item">
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="repo-name">
                        <Icon name="folder-git-2" size={16} /> {r.name}
                      </a>
                      <p className="repo-desc">{r.description || <span className="muted">Sin descripción</span>}</p>
                      <div className="repo-meta">
                        {r.language && <span>{r.language}</span>}
                        <span>
                          <Icon name="star" size={12} /> {r.stars}
                        </span>
                        <span className={r.hasReadme ? 'ok' : r.hasReadme === false ? 'bad' : ''}>
                          README: {r.hasReadme == null ? 'sin mirar' : r.hasReadme ? 'sí' : 'no'}
                        </span>
                        <span className={r.homepage ? 'ok' : 'bad'}>Demo: {r.homepage ? 'sí' : 'no'}</span>
                        <span className={r.license ? 'ok' : 'bad'}>Licencia: {r.license ?? 'no'}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        ) : (
          <>
            <p className="note">
              <Icon name="info" size={14} />
              {github.status === 'not-linked'
                ? 'No hay ningún GitHub enlazado en la web. Si existe uno, se puede escribir al analizar para que se mire.'
                : github.status === 'not-found'
                  ? `No existe el usuario «${github.username}» en GitHub.`
                  : github.reason || 'No se pudo consultar GitHub.'}
            </p>
            {ghChecks.length > 0 && <CheckList checks={ghChecks} />}
          </>
        )}
      </section>
    </div>
  );
}
