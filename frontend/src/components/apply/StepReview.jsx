import { Badge, Button, CheckIcon, Checkbox, TextButton } from '../ui.jsx';
import { accountName } from '../../config.js';
import { useDraft } from '../../context/DraftContext.jsx';

const fmtDate = (iso) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d} / ${m} / ${y}`;
};

export default function StepReview({ goto }) {
  const { draft, update } = useDraft();
  const p = draft.personal;
  const a = draft.address;
  const v = draft.idCheck;
  const ok = { status: 'Complete', tone: 'positive' };
  const idTag = !v ? { status: 'Missing', tone: 'negative' } : v.route === 'VERIFIED' ? ok : v.route === 'REVIEW' ? { status: 'Being verified', tone: 'warning' } : { status: 'Retake needed', tone: 'negative' };
  const faceTag = draft.selfie.taken ? ok : { status: 'At branch', tone: 'warning' };

  const rows = [
    { title: 'Account', value: `${accountName(draft.account)} · ${draft.purpose}${draft.branch ? ` · ${draft.branch}` : ''}`, ...ok, step: 1 },
    { title: 'Personal details', value: `${p.name || '—'} · DOB ${fmtDate(p.dob)} · PAN ${p.pan || '—'} · ${p.mobile || '—'}`, ...ok, step: 2 },
    { title: 'Address', value: `${a.l1}${a.l2 ? `, ${a.l2}` : ''}, ${a.city} ${a.pin} · ${a.proofType} uploaded`, ...ok, step: 3 },
    { title: 'ID verification', value: 'PAN card photo', ...idTag, step: 4 },
    { title: 'Face verification', value: draft.selfie.taken ? 'Live selfie taken' : 'To be done at a branch', ...faceTag, step: 5 },
  ];

  return (
    <>
      <div className="flex flex-col gap-3">
        {rows.map((r) => (
          <div key={r.title} className="flex flex-wrap items-start gap-4 rounded-xl border border-line p-4">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-ink-subtle">{r.title}</div>
              <div className="mt-0.5 break-words text-[15px] leading-[22px]">{r.value}</div>
            </div>
            <Badge tone={r.tone}>{r.status}</Badge>
            <TextButton onClick={() => goto(r.step)} aria-label={`Edit ${r.title}`}>
              Edit
            </TextButton>
          </div>
        ))}
      </div>
      <Checkbox className="mt-5" checked={draft.confirmed} onChange={() => update({ confirmed: !draft.confirmed })}>
        I confirm these details are correct and agree that Spark Bank may verify my documents.
      </Checkbox>
    </>
  );
}

export function Submitted() {
  const { draft, reset } = useDraft();
  const route = draft.idCheck?.route;
  const text =
    route === 'VERIFIED'
      ? 'Your ID was verified automatically. We’re setting up your account and will email you how to start using it.'
      : 'Your ID photo is with a Spark Bank team member for a quick check. We’ll email you the outcome, or tell you if we need anything else.';
  return (
    <div className="py-6 text-center" role="status">
      <div aria-hidden="true" className="mx-auto grid size-14 place-items-center rounded-full bg-positive-soft">
        <CheckIcon size={28} />
      </div>
      <h2 className="mb-1.5 mt-4 font-display text-2xl font-bold">Application submitted</h2>
      <p className="num m-0 text-[15px] text-ink-muted">
        Your application ID is <b className="text-ink">{draft.id}</b>. Keep it to track your status.
      </p>
      <p className="mx-auto mb-0 mt-3 max-w-[440px] text-sm leading-5 text-ink-muted">{text}</p>
      <Button variant="secondary" className="mt-6" onClick={reset}>
        Start a new application
      </Button>
    </div>
  );
}
