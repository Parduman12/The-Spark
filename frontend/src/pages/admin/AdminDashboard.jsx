import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import IdCard from '../../components/IdCard.jsx';
import { Badge, Button, SparkMark, SrLabel, StatBars, cx } from '../../components/ui.jsx';
import { accountName } from '../../config.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../services/api.js';
import { statRows } from '../../services/mockVerification.js';

const ST = {
  IN_REVIEW: { status: 'Pending review', tone: 'warning' },
  APPROVED: { status: 'Approved', tone: 'positive' },
  VERIFIED: { status: 'Auto-verified', tone: 'positive' },
  CORRECTION_REQUESTED: { status: 'Correction requested', tone: 'action' },
  REJECTED: { status: 'Rejected', tone: 'negative' },
  RETAKE_REQUIRED: { status: 'Retake requested', tone: 'negative' },
};
const DECIDED = ['APPROVED', 'CORRECTION_REQUESTED', 'REJECTED'];
const CHECK_TONE = { Match: 'positive', OK: 'positive', Mismatch: 'negative', Variation: 'negative', Flag: 'negative', Unclear: 'warning' };
const REASONS = ['Photo too blurry to confirm', 'Name differs from ID', 'Date of birth differs from ID', 'Signs of tampering', 'Wrong document type'];

function ago(iso) {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000));
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}
const when = (iso) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
const initials = (name) => name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

const VIEWS = [
  { id: 'queue', label: 'ID review queue' },
  { id: 'approved', label: 'Approved' },
  { id: 'corrections', label: 'Corrections requested' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'audit', label: 'Audit log' },
  { id: 'policy', label: 'Review policy' },
];

const VIEW_TEST = {
  queue: (c) => c.status === 'IN_REVIEW' || DECIDED.includes(c.status),
  approved: (c) => c.status === 'APPROVED' || c.status === 'VERIFIED',
  corrections: (c) => c.status === 'CORRECTION_REQUESTED',
  rejected: (c) => c.status === 'REJECTED',
};

const FILTERS = {
  pending: { label: 'Pending', test: (c) => c.status === 'IN_REVIEW' },
  suspicious: { label: 'High suspicion', test: (c) => c.status === 'IN_REVIEW' && (c.verification?.suspicion ?? 0) >= 50 },
  mismatch: { label: 'Detail mismatch', test: (c) => c.status === 'IN_REVIEW' && c.verification?.kind === 'mismatch' },
  decided: { label: 'Decided', test: (c) => DECIDED.includes(c.status) },
};

/** Selfie next to the ID photo so staff can compare the faces. The AI never decides if they match. */
function FaceCheck({ idImage, selfie }) {
  const Frame = ({ src, label, empty }) => (
    <figure className="m-0 min-w-0 flex-[1_1_200px]">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-sunken">
        {src ? <img src={src} alt={label} className="absolute inset-0 h-full w-full object-cover" /> : <div className="grid h-full place-items-center p-4 text-center text-[13px] text-ink-subtle">{empty}</div>}
      </div>
      <figcaption className="mt-1.5 flex items-center justify-between text-[13px] text-ink-muted">
        <span>{label}</span>
        {src && (
          <a href={src} target="_blank" rel="noreferrer" className="font-semibold text-action hover:underline">
            Open
          </a>
        )}
      </figcaption>
    </figure>
  );
  return (
    <div className="mt-5 rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="m-0 font-display text-base font-bold">Face verification</h3>
        <span className="text-xs text-ink-subtle">Compare the faces yourself · the AI does not decide this</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-4">
        <Frame src={idImage} label="Photo on ID" empty="No ID photo stored" />
        <Frame
          src={selfie?.image}
          label="Live selfie"
          empty={selfie?.skipped ? 'Customer chose to verify their face at a branch' : 'No selfie stored'}
        />
      </div>
      {selfie?.note && <p className="mb-0 mt-2 text-[13px] text-ink-muted">Selfie check: {selfie.note}{selfie.simulated ? ' (simulated)' : ''}</p>}
    </div>
  );
}

function CaseDetail({ c, onDecide, onUndo, busy }) {
  const [reason, setReason] = useState(REASONS[0]);
  const [note, setNote] = useState('');
  const v = c.verification;
  const st = ST[c.status] ?? ST.IN_REVIEW;
  const open = c.status === 'IN_REVIEW';

  useEffect(() => {
    setNote('');
    setReason(v?.kind === 'mismatch' ? (v.reason.startsWith('Name') ? REASONS[1] : REASONS[2]) : v?.kind === 'suspicious' ? REASONS[3] : REASONS[0]);
  }, [c.id, v?.kind, v?.reason]);

  return (
    <section aria-label="Case detail" className="min-w-0 flex-[999_1_520px] rounded-2xl border border-line bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="m-0 font-display text-2xl font-bold">{c.applicant.name}</h2>
          <p className="num mb-0 mt-1 text-sm text-ink-muted">
            {c.id} · {accountName(c.account)} · {c.doc} · submitted {ago(c.createdAt)}
          </p>
        </div>
        <Badge tone={st.tone} className="!rounded-lg !px-2.5 !py-1 !text-[13px]">{st.status}</Badge>
      </div>

      {v ? (
        <>
          <div className="mt-5 flex flex-wrap gap-6">
            <div className="min-w-0 flex-[1_1_300px]">
              <IdCard image={v.image} dobFlag={v.kind === 'suspicious'} label="Customer’s ID photo" />
              {v.image ? (
                <a href={v.image} target="_blank" rel="noreferrer" className="mt-2.5 inline-block text-[13px] font-semibold text-action hover:underline">
                  Open full-size photo
                </a>
              ) : (
                <p className="mb-0 mt-2.5 text-[13px] text-ink-subtle">{v.route === 'RETAKE' ? 'Photo was unreadable and was not stored.' : 'No photo stored for this case.'}</p>
              )}
            </div>
            <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-2.5">
              <StatBars items={statRows(v)} labelWidth={130} />
              <div className="mt-1.5 rounded-xl bg-brass-soft px-3.5 py-3">
                <div className="text-xs font-bold text-brass-ink">AI SUMMARY · ADVISORY ONLY{v.simulated ? ' · SIMULATED' : ''}</div>
                <p className="mb-0 mt-1.5 text-sm leading-5 text-ink">{v.ai}</p>
              </div>
            </div>
          </div>

          <FaceCheck idImage={v.image} selfie={c.selfie} />

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-sm">
              <thead>
                <tr className="bg-sunken text-left">
                  <th className="rounded-l-lg px-3 py-2.5 font-semibold">Field</th>
                  <th className="px-3 py-2.5 font-semibold">Read from ID</th>
                  <th className="px-3 py-2.5 font-semibold">On application</th>
                  <th className="rounded-r-lg px-3 py-2.5 font-semibold">Check</th>
                </tr>
              </thead>
              <tbody>
                {v.fields.map((f) => (
                  <tr key={f.k} className="border-b border-line">
                    <td className="px-3 py-2.5 text-ink-muted">{f.k}</td>
                    <td className="num px-3 py-2.5">{f.id}</td>
                    <td className="num px-3 py-2.5">{f.form}</td>
                    <td className="px-3 py-2.5">
                      <Badge tone={CHECK_TONE[f.check]}>{f.check}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="mt-5 text-sm text-ink-muted">No ID photo has been checked for this application yet.</p>
      )}

      <div className="mt-5 border-t border-line pt-5">
        {open ? (
          <>
            <div className="flex flex-wrap gap-4">
              <div className="grid flex-[1_1_220px] content-start gap-1.5">
                <label htmlFor="reason" className="text-sm font-semibold">Reason (for correction or rejection)</label>
                <select id="reason" value={reason} onChange={(e) => setReason(e.target.value)} className="h-[42px] rounded-[10px] border border-line-strong bg-white px-2.5 text-sm text-ink">
                  {REASONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div className="grid flex-[2_1_300px] gap-1.5">
                <label htmlFor="note" className="text-sm font-semibold">Note to the customer and audit log</label>
                <textarea
                  id="note"
                  rows={2}
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. PAN number confirmed by zooming in; blur does not affect key fields."
                  className="resize-y rounded-[10px] border border-line-strong px-3 py-2.5 text-sm leading-5 text-ink placeholder:text-ink-subtle"
                />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Button variant="success" disabled={busy} onClick={() => onDecide('approved', { note })}>Approve</Button>
              <Button variant="soft" disabled={busy} onClick={() => onDecide('correction', { reason, note })}>Request correction</Button>
              <Button variant="dangerOutline" disabled={busy} onClick={() => onDecide('rejected', { reason, note })}>Reject</Button>
              <span className="self-center text-[13px] text-ink-subtle">The customer is notified and their status updates.</span>
            </div>
          </>
        ) : (
          <div className={cx('flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3.5', { positive: 'bg-positive-soft', action: 'bg-action-soft', negative: 'bg-negative-soft', warning: 'bg-warning-soft' }[st.tone])}>
            <span className="text-sm leading-5">
              <b className={{ positive: 'text-positive', action: 'text-action', negative: 'text-negative', warning: 'text-warning' }[st.tone]}>{st.status}</b>
              {c.decision ? ` by ${c.decision.by} · ${ago(c.decision.at)}` : c.status === 'VERIFIED' ? ' by the system · no review needed' : ''}
              <br />
              <span className="text-ink-muted">
                {c.decision?.reason && `${c.decision.reason}. `}
                {c.decision?.note ? `“${c.decision.note}”` : c.decision ? 'No note added.' : v?.ai}
              </span>
            </span>
            {DECIDED.includes(c.status) && (
              <Button variant="secondary" size="md" className="!h-9 !text-sm" disabled={busy} onClick={onUndo}>
                Undo
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function AuditLog({ cases }) {
  const events = cases
    .flatMap((c) => c.audit.map((a) => ({ ...a, id: c.id, name: c.applicant.name })))
    .sort((a, b) => new Date(b.at) - new Date(a.at));
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="bg-sunken text-left">
              <th className="px-4 py-3 font-semibold">When</th>
              <th className="px-4 py-3 font-semibold">Application</th>
              <th className="px-4 py-3 font-semibold">Action</th>
              <th className="px-4 py-3 font-semibold">By</th>
              <th className="px-4 py-3 font-semibold">Note</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e, i) => (
              <tr key={i} className="border-t border-line">
                <td className="whitespace-nowrap px-4 py-2.5 text-ink-muted">{when(e.at)}</td>
                <td className="num px-4 py-2.5">
                  {e.id} · {e.name}
                </td>
                <td className="px-4 py-2.5">{e.action}</td>
                <td className="px-4 py-2.5 text-ink-muted">{e.actor}</td>
                <td className="px-4 py-2.5 text-ink-muted">{e.note || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Policy() {
  const rows = [
    ['Quality score below 40 (unreadable)', 'Customer asked to retake the photo', 'negative'],
    ['Quick AI check: not a PAN card, or suspicion above 80%', 'Customer asked to upload a PAN card', 'negative'],
    ['Readable PAN card photo', 'Saved and sent to you for manual verification', 'warning'],
  ];
  return (
    <section className="max-w-[880px] rounded-2xl border border-line bg-white p-6">
      <h2 className="m-0 font-display text-xl font-bold">How IDs are routed</h2>
      <p className="mb-4 mt-1.5 text-sm text-ink-muted">The quality score is measured from the photo itself (sharpness first, then lighting, glare and resolution). The same rules apply to every customer.</p>
      <div className="flex flex-col gap-2">
        {rows.map(([rule, result, tone]) => (
          <div key={rule} className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-line px-4 py-3 text-sm">
            <span>{rule}</span>
            <Badge tone={tone}>{result}</Badge>
          </div>
        ))}
      </div>
      <h3 className="mb-2 mt-6 font-display text-base font-bold">Your role</h3>
      <ul className="m-0 pl-5 text-sm leading-6 text-ink-muted">
        <li>Every accepted ID is verified by a person. The AI only filters out unusable photos and writes an advisory summary; it never approves anyone.</li>
        <li>Choose a reason and add a note for corrections and rejections so the customer knows what to do.</li>
        <li>Name variations (initials, transliteration) are common and are not by themselves a reason to reject.</li>
        <li>Every decision, and every undo, is recorded in the audit log.</li>
      </ul>
    </section>
  );
}

export default function AdminDashboard() {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  const [cases, setCases] = useState(null);
  const [view, setView] = useState('queue');
  const [filter, setFilter] = useState('pending');
  const [sel, setSel] = useState(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.listCases().then(setCases).catch((e) => setError(e.message));
  }, []);

  const counts = useMemo(() => {
    if (!cases) return {};
    return {
      queue: cases.filter((c) => c.status === 'IN_REVIEW').length,
      approved: cases.filter(VIEW_TEST.approved).length,
      corrections: cases.filter(VIEW_TEST.corrections).length,
      rejected: cases.filter(VIEW_TEST.rejected).length,
    };
  }, [cases]);

  const rows = useMemo(() => {
    if (!cases || !VIEW_TEST[view]) return [];
    const q = search.trim().toLowerCase();
    let list = cases.filter(VIEW_TEST[view]);
    if (view === 'queue') list = list.filter(FILTERS[filter].test);
    if (q) list = list.filter((c) => c.id.toLowerCase().includes(q) || c.applicant.name.toLowerCase().includes(q));
    return list;
  }, [cases, view, filter, search]);

  // Keep a just-decided case on screen (with Undo) even after it leaves the current filter.
  const selected =
    rows.find((c) => c.id === sel) ?? (sel && VIEW_TEST[view] ? cases?.find((c) => c.id === sel && VIEW_TEST[view](c)) : null) ?? rows[0] ?? null;

  async function decide(state, payload) {
    setBusy(true);
    try {
      const updated = await api.decide(selected.id, state, { ...payload, by: admin.name });
      setCases((cs) => cs.map((c) => (c.id === updated.id ? updated : c)));
      setSel(updated.id);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function undo() {
    setBusy(true);
    try {
      const updated = await api.undo(selected.id, admin.name);
      setCases((cs) => cs.map((c) => (c.id === updated.id ? updated : c)));
    } finally {
      setBusy(false);
    }
  }

  const pending = cases?.filter((c) => c.status === 'IN_REVIEW') ?? [];
  const tiles = [
    { label: 'Awaiting review', value: pending.length, ink: 'text-ink' },
    { label: 'High suspicion', value: pending.filter((c) => (c.verification?.suspicion ?? 0) >= 50).length, ink: 'text-negative' },
    { label: 'Decided', value: cases?.filter((c) => DECIDED.includes(c.status)).length ?? 0, ink: 'text-positive' },
    { label: 'Auto-verified', value: cases?.filter((c) => c.status === 'VERIFIED').length ?? 0, ink: 'text-ink' },
  ];
  const title = VIEWS.find((x) => x.id === view).label;

  return (
    <div className="flex min-h-screen flex-wrap bg-page text-ink">
      {/* Sidebar */}
      <aside className="dark box-border max-w-[240px] flex-[1_1_220px] bg-brand px-3.5 py-5 text-on-brand-muted max-md:max-w-none">
        <div className="flex items-center gap-2.5 px-2 pb-5">
          <SparkMark size={28} bg="#16304F" />
          <span className="font-display text-base font-extrabold text-white">
            Spark Bank <span className="font-semibold text-brass-light">Staff</span>
          </span>
        </div>
        <nav aria-label="Staff" className="flex flex-col gap-0.5 text-sm max-md:flex-row max-md:flex-wrap">
          {VIEWS.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-current={view === x.id ? 'page' : undefined}
              onClick={() => {
                setView(x.id);
                setSel(null);
              }}
              className={cx(
                'flex cursor-pointer items-center justify-between gap-2 rounded-[10px] border-0 px-3 py-2.5 text-left',
                view === x.id ? 'bg-brand-2 font-semibold text-white' : 'bg-transparent text-on-brand-muted hover:bg-brand-2/60 hover:text-white',
              )}
            >
              {x.label}
              {x.id in counts && counts[x.id] > 0 && (
                <span className={cx('num rounded-full px-2 text-xs leading-5', x.id === 'queue' ? 'bg-brass text-brand' : 'bg-brand-2 text-on-brand-muted')}>{counts[x.id]}</span>
              )}
            </button>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-[999_1_720px]">
        {/* Top bar */}
        <header className="flex flex-wrap items-center gap-3 border-b border-line bg-white px-6 py-3">
          <h1 className="m-0 flex-auto font-display text-xl font-bold">{view === 'queue' ? 'ID verification review' : title}</h1>
          {VIEW_TEST[view] && (
            <>
              <SrLabel htmlFor="search">Search applications</SrLabel>
              <input
                id="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or application ID"
                className="h-[38px] w-[260px] max-w-full rounded-[10px] border border-line-strong px-3 text-sm placeholder:text-ink-subtle"
              />
            </>
          )}
          <div className="flex items-center gap-2 text-sm">
            <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-sunken text-[13px] font-bold text-ink-muted">
              {initials(admin.name)}
            </span>
            <span>
              <b>{admin.name}</b>
              <br />
              <span className="text-xs text-ink-subtle">{admin.role}</span>
            </span>
          </div>
          <Button
            variant="secondary"
            size="md"
            className="!h-9 !text-sm"
            onClick={() => {
              logout();
              navigate('/admin/login', { replace: true });
            }}
          >
            Sign out
          </Button>
        </header>

        <main id="queue" className="flex flex-col gap-5 p-6">
          {error && (
            <p role="alert" className="m-0 rounded-[10px] bg-negative-soft px-3.5 py-2.5 text-sm text-negative">
              {error}
            </p>
          )}
          {!cases ? (
            <p className="text-sm text-ink-muted">Loading cases…</p>
          ) : view === 'audit' ? (
            <AuditLog cases={cases} />
          ) : view === 'policy' ? (
            <Policy />
          ) : (
            <>
              {view === 'queue' && (
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                  {tiles.map((t) => (
                    <div key={t.label} className="rounded-[14px] border border-line bg-white px-[18px] py-4">
                      <div className="text-[13px] text-ink-muted">{t.label}</div>
                      <div className={cx('num text-[28px] font-bold leading-9', t.ink)}>{t.value}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-start gap-5">
                <section aria-label="Cases" className="min-w-0 max-w-[420px] flex-[1_1_340px] overflow-hidden rounded-2xl border border-line bg-white max-lg:max-w-none">
                  {view === 'queue' && (
                    <div role="tablist" className="flex flex-wrap gap-1.5 border-b border-line p-3">
                      {Object.entries(FILTERS).map(([k, f]) => (
                        <button
                          key={k}
                          type="button"
                          role="tab"
                          aria-selected={filter === k}
                          onClick={() => {
                            setFilter(k);
                            setSel(null);
                          }}
                          className={cx(
                            'h-[30px] cursor-pointer rounded-full border px-2.5 text-[13px] font-semibold',
                            filter === k ? 'border-action bg-action-soft text-action' : 'border-line bg-white text-ink-muted hover:border-line-strong',
                          )}
                        >
                          {f.label} ({cases.filter(f.test).length})
                        </button>
                      ))}
                    </div>
                  )}
                  {rows.length === 0 ? (
                    <p className="m-0 p-6 text-center text-sm text-ink-muted">No applications here.</p>
                  ) : (
                    <ul className="m-0 list-none p-0">
                      {rows.map((c) => {
                        const on = selected?.id === c.id;
                        const st = ST[c.status] ?? ST.IN_REVIEW;
                        const sus = (c.verification?.suspicion ?? 0) >= 50;
                        return (
                          <li key={c.id}>
                            <button
                              type="button"
                              aria-current={on ? 'true' : undefined}
                              onClick={() => setSel(c.id)}
                              className={cx(
                                'grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 gap-y-1 border-0 border-l-4 border-t border-t-line px-4 py-3.5 text-left',
                                on ? 'border-l-action bg-action-soft' : 'border-l-transparent bg-white hover:bg-page',
                              )}
                            >
                              <span className="text-[15px] font-semibold text-ink">{c.applicant.name}</span>
                              <Badge tone={st.tone} className="justify-self-end">{st.status}</Badge>
                              <span className="num text-[13px] text-ink-muted">
                                {c.id} · {c.doc}
                              </span>
                              <span className="justify-self-end text-xs text-ink-subtle">{ago(c.createdAt)}</span>
                              <span className={cx('col-span-full text-[13px]', sus ? 'text-negative' : 'text-ink-muted')}>{c.verification?.reason}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                {selected ? (
                  <CaseDetail key={selected.id} c={selected} busy={busy} onDecide={decide} onUndo={undo} />
                ) : (
                  <section className="flex-[999_1_520px] rounded-2xl border border-line bg-white p-10 text-center text-sm text-ink-muted">Select an application to review it.</section>
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
