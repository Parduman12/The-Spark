import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Logo, cx } from '../components/ui.jsx';
import { StepAccount, StepPersonal, StepAddress, validatePersonal, validateAddress } from '../components/apply/DetailSteps.jsx';
import StepId from '../components/apply/StepId.jsx';
import StepFace from '../components/apply/StepFace.jsx';
import StepReview, { Submitted } from '../components/apply/StepReview.jsx';
import AssistantCard from '../components/apply/AssistantCard.jsx';
import { useDraft } from '../context/DraftContext.jsx';
import { api } from '../services/api.js';

const STEPS = [
  { t: 'Account', sub: 'Choose what to open', intro: 'Pick the account that fits you.' },
  { t: 'Personal details', sub: 'Name, contact, PAN', intro: 'Enter your details exactly as they appear on your PAN card.' },
  { t: 'Address', sub: 'Where you live', intro: 'Tell us where you live now and upload one address proof.' },
  { t: 'ID verification', sub: 'PAN card photo', intro: 'Upload a photo of your PAN card or use your camera. We check it straight away.' },
  { t: 'Face verification', sub: 'Live selfie', intro: 'We match a live selfie to the photo on your ID.' },
  { t: 'Review and submit', sub: 'Check everything', intro: 'Check your details. You can still edit any section.' },
];

export default function Apply() {
  const { draft, update } = useDraft();
  const [errors, setErrors] = useState({});
  const [stepError, setStepError] = useState('');
  const [aiOpen, setAiOpen] = useState(() => window.matchMedia('(min-width: 1100px)').matches);
  const [submitting, setSubmitting] = useState(false);
  const step = draft.step;
  const maxStep = draft.maxStep ?? step;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setStepError('');
  }, [step]);

  const goto = (n) => update({ step: n, maxStep: Math.max(maxStep, n) });

  function validateStep() {
    if (step === 2) return validatePersonal(draft.personal);
    if (step === 3) return validateAddress(draft.address);
    return {};
  }

  async function next() {
    const er = validateStep();
    setErrors(er);
    if (Object.keys(er).length) {
      setStepError('Please fix the highlighted fields.');
      return;
    }
    if (step === 4) {
      if (!draft.idCheck) return setStepError('Upload or take a photo of your PAN card to continue.');
      if (draft.idCheck.route === 'RETAKE') return setStepError('This photo is too blurry to read. Please retake it before continuing.');
    }
    if (step === 5 && !draft.selfie.taken && !draft.selfie.skipped) return setStepError('Take a selfie to continue, or choose to verify at a branch.');
    if (step === 6) {
      if (!draft.confirmed) return setStepError('Please tick the box to confirm your details.');
      setSubmitting(true);
      try {
        await api.submitApplication(draft);
        update({ submitted: true });
      } catch (e) {
        setStepError(e.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }
    goto(step + 1);
  }

  const cur = STEPS[step - 1];

  return (
    <div className="min-h-screen bg-page text-ink">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-3 px-6 py-3">
          <Logo to="/" size={28} text="text-lg" />
          <span className="flex-auto text-sm text-ink-muted">
            Account application · <span className="num">{draft.id}</span>
          </span>
          <Button variant="soft" size="md" className="!h-9 !text-sm" aria-pressed={aiOpen} onClick={() => setAiOpen((v) => !v)}>
            Ask the assistant
          </Button>
          <Button variant="secondary" size="md" className="!h-9 !text-sm" to="/">
            Save and exit
          </Button>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1200px] flex-wrap items-start gap-8 px-6 pb-16 pt-8">
        {/* Stepper */}
        <nav aria-label="Application steps" className="min-w-0 max-w-[280px] flex-[1_1_240px] max-md:max-w-none">
          <ol className="m-0 flex list-none flex-col gap-1 p-0 max-md:flex-row max-md:overflow-x-auto">
            {STEPS.map((x, i) => {
              const n = i + 1;
              const done = n < step || (draft.submitted && n <= 6);
              const isCur = n === step && !draft.submitted;
              const reachable = n <= maxStep && !draft.submitted;
              return (
                <li key={x.t} className="max-md:shrink-0">
                  <button
                    type="button"
                    onClick={() => reachable && goto(n)}
                    disabled={!reachable}
                    aria-current={isCur ? 'step' : undefined}
                    className={cx(
                      'flex w-full items-center gap-3 rounded-[10px] border-0 px-3 py-2.5 text-left disabled:cursor-default',
                      isCur ? 'bg-action-soft' : 'bg-transparent',
                      reachable && !isCur && 'cursor-pointer hover:bg-sunken',
                    )}
                  >
                    <span
                      className={cx(
                        'num grid size-7 flex-none place-items-center rounded-full text-[13px] font-bold',
                        done ? 'bg-positive text-white' : isCur ? 'bg-action text-white' : 'bg-sunken text-ink-muted',
                      )}
                    >
                      {done ? '✓' : n}
                    </span>
                    <span>
                      <span className={cx('block text-[15px] font-semibold', isCur ? 'text-action' : 'text-ink')}>{x.t}</span>
                      <span className="block text-xs text-ink-subtle max-md:hidden">{x.sub}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {draft.prefilled.length > 0 && (
            <div className="mt-5 rounded-xl bg-brass-soft p-3.5 text-[13px] leading-[19px] text-brass-ink max-md:hidden">
              <b>Filled by the assistant</b> fields are marked. Check them before you continue.
            </div>
          )}
        </nav>

        {/* Main panel */}
        <main className="min-w-0 flex-[999_1_560px]">
          <div className="rounded-2xl border border-line bg-white p-6 shadow-card sm:p-8">
            {draft.submitted ? (
              <Submitted />
            ) : (
              <>
                <p className="num m-0 text-[13px] font-semibold text-action">STEP {step} OF 6</p>
                <h1 className="mb-1.5 mt-1.5 font-display text-[28px] font-bold leading-9 tracking-[-0.5px]">{cur.t}</h1>
                <p className="mb-7 mt-0 text-[15px] leading-[22px] text-ink-muted">{cur.intro}</p>

                {step === 1 && <StepAccount />}
                {step === 2 && <StepPersonal errors={errors} setErrors={setErrors} />}
                {step === 3 && <StepAddress errors={errors} setErrors={setErrors} />}
                {step === 4 && <StepId />}
                {step === 5 && <StepFace />}
                {step === 6 && <StepReview goto={goto} />}

                {stepError && (
                  <p role="alert" className="mb-0 mt-6 rounded-[10px] bg-negative-soft px-3.5 py-3 text-sm text-negative">
                    {stepError}
                  </p>
                )}

                <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                  <Button variant="secondary" onClick={() => goto(step - 1)} disabled={step === 1}>
                    Back
                  </Button>
                  <span className="text-[13px] text-ink-subtle">Progress saved automatically</span>
                  <Button onClick={next} disabled={submitting}>
                    {step === 6 ? (submitting ? 'Submitting…' : 'Submit application') : 'Save and continue'}
                  </Button>
                </div>
              </>
            )}
          </div>
          {draft.submitted && (
            <p className="mt-4 text-center text-sm text-ink-muted">
              <Link to="/" className="font-semibold text-action">Back to home</Link>
            </p>
          )}
        </main>

        {aiOpen && <AssistantCard step={step} account={draft.account} onClose={() => setAiOpen(false)} />}
      </div>
    </div>
  );
}
