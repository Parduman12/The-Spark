import { useEffect, useState } from 'react';
import { Button, Modal, CloseButton } from '../ui.jsx';
import { accountName } from '../../config.js';
import { useDraft } from '../../context/DraftContext.jsx';
import { api } from '../../services/api.js';

const DOT = { done: '#0B7A50', problem: '#BF3328', wait: '#9A5800', todo: '#808C9F' };

function progressFor(c) {
  const s = c.status;
  const idStep =
    s === 'RETAKE_REQUIRED' ? { state: 'problem', note: 'Too blurry to read. Please retake it in better light.' }
      : s === 'IN_REVIEW' ? { state: 'wait', note: 'A team member is verifying your ID. This may take a while.' }
        : s === 'CORRECTION_REQUESTED' ? { state: 'problem', note: c.decision?.note || `Please correct: ${c.decision?.reason ?? 'your details'}.` }
          : s === 'REJECTED' ? { state: 'problem', note: c.decision?.note || 'Not approved. Contact us for details.' }
            : { state: 'done', note: s === 'APPROVED' ? 'Approved by a team member' : 'Verified automatically' };
  const ok = s === 'VERIFIED' || s === 'APPROVED';
  return {
    steps: [
      { title: 'Your details', state: 'done', note: 'Completed' },
      { title: 'ID photo', ...idStep },
      {
        title: 'Face verification',
        state: c.selfie?.taken ? 'done' : c.selfie?.skipped ? 'wait' : 'todo',
        note: c.selfie?.taken ? 'Live selfie taken' : c.selfie?.skipped ? 'To be done at a branch. We’ll contact you.' : 'Waiting for your ID photo',
      },
      { title: 'Account set-up', state: ok ? 'wait' : 'todo', note: ok ? 'We’re setting up your account and will email you' : 'Not started' },
    ],
    action: s === 'RETAKE_REQUIRED' ? 'Retake ID photo' : s === 'CORRECTION_REQUESTED' ? 'Correct my details' : null,
  };
}

export default function ResumeModal({ appId, onClose, onContinue }) {
  const { draft, update } = useDraft();
  const id = appId.trim().toUpperCase();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let live = true;
    if (!/^SPK-\d{6}$/.test(id)) {
      setState({ error: 'Application IDs look like SPK-204817.' });
      return undefined;
    }
    if (draft.id === id && !draft.submitted) {
      setState({ draft: true });
      return undefined;
    }
    api
      .getApplication(id)
      .then((c) => live && setState({ c }))
      .catch((e) => live && setState({ error: e.message }));
    return () => {
      live = false;
    };
  }, [id, draft.id, draft.submitted]);

  const p = state.c && progressFor(state.c);

  return (
    <Modal label="Your application" onClose={onClose} maxWidth="max-w-[480px]">
      <div className="flex items-start justify-between">
        <div>
          <p className="m-0 text-[13px] text-ink-subtle">Application</p>
          <h2 className="num mb-0 mt-0.5 font-display text-2xl font-bold">{id || '—'}</h2>
          {state.c && <p className="mb-0 mt-1 text-sm text-ink-muted">{accountName(state.c.account)}</p>}
          {state.draft && <p className="mb-0 mt-1 text-sm text-ink-muted">{accountName(draft.account)} · not submitted yet</p>}
        </div>
        <CloseButton onClick={onClose} />
      </div>

      {state.loading && <p className="mt-6 text-sm text-ink-muted">Looking up your application…</p>}
      {state.error && (
        <p role="alert" className="mb-0 mt-6 rounded-[10px] bg-negative-soft px-3.5 py-3 text-sm text-negative">
          {state.error}
        </p>
      )}

      {state.draft && (
        <>
          <p className="mt-5 text-sm leading-5 text-ink-muted">You’re on step {draft.step} of 6. Your details are saved on this device.</p>
          <Button className="w-full" onClick={onContinue}>Continue application</Button>
        </>
      )}

      {p && (
        <>
          <ol className="my-[22px] flex list-none flex-col gap-1 p-0">
            {p.steps.map((s, i) => (
              <li key={s.title} className="flex items-start gap-3 rounded-[10px] px-3 py-2.5" style={{ background: s.state === 'problem' ? '#FBEAE8' : s.state === 'wait' ? '#FCF0DE' : '#FFFFFF' }}>
                <span aria-hidden="true" className="grid size-6 flex-none place-items-center rounded-full text-xs font-bold text-white" style={{ background: DOT[s.state] }}>
                  {s.state === 'done' ? '✓' : s.state === 'problem' ? '!' : i + 1}
                </span>
                <div>
                  <div className="text-[15px] font-semibold">{s.title}</div>
                  <div className="text-[13px] leading-[18px]" style={{ color: s.state === 'problem' ? '#BF3328' : s.state === 'wait' ? '#9A5800' : '#5F6B7D' }}>
                    {s.note}
                  </div>
                </div>
              </li>
            ))}
          </ol>
          {/* Only the browser that started the application (holds its token) can continue it.
              The live API never returns personal details to a status lookup. */}
          {p.action && !(state.c.applicant || (draft.id === state.c.id && draft.token)) && (
            <p className="m-0 rounded-[10px] bg-action-soft px-3.5 py-3 text-sm leading-5 text-ink">
              To {p.action.toLowerCase()}, continue on the device you applied from, or raise a ticket below and we’ll help.
            </p>
          )}
          {p.action && (state.c.applicant || (draft.id === state.c.id && draft.token)) && (
            <Button
              className="w-full"
              onClick={() => {
                const c = state.c;
                update({
                  id: c.id,
                  account: c.account,
                  personal: c.applicant ?? draft.personal,
                  address: c.address ? { ...c.address, sameAddress: true } : draft.address,
                  idCheck: null,
                  selfie: { taken: false, image: null, simulated: true },
                  step: p.action === 'Retake ID photo' ? 4 : 2,
                  submitted: false,
                  prefilled: [],
                });
                onContinue();
              }}
            >
              {p.action}
            </Button>
          )}
          <p className="mb-0 mt-3 text-center text-[13px] text-ink-muted">
            Your details are saved. Need help?{' '}
            <a href="#help" onClick={onClose} className="font-semibold text-action">
              Chat with us
            </a>
          </p>
        </>
      )}
    </Modal>
  );
}
