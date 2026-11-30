import { useCallback, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import IdCard from '../IdCard.jsx';
import { Button, TextButton, cx } from '../ui.jsx';
import { MAX_UPLOAD_MB } from '../../config.js';
import { useDraft } from '../../context/DraftContext.jsx';
import { api } from '../../services/api.js';
import { makeDemoCard } from '../../services/demoCard.js';

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

// Customers see a plain message only. Scores and reasons are for staff (admin dashboard).
const OUTCOME = {
  VERIFIED: {
    title: 'Image is clear',
    bg: 'bg-positive-soft',
    ink: 'text-positive',
    body: 'Your ID has been checked. You can continue.',
  },
  REVIEW: {
    title: 'Image received · verification will take a while',
    bg: 'bg-warning-soft',
    ink: 'text-warning',
    body: 'A team member will verify your ID photo. This can take a little while. You can carry on with your application meanwhile.',
  },
  RETAKE: {
    title: 'Image is not clear · please re-upload',
    bg: 'bg-negative-soft',
    ink: 'text-negative',
    body: 'We couldn’t read your ID from this photo. Upload a clearer one: lay the card flat in good light and hold steady.',
  },
};

/** Colours come from the route; the wording comes from the server when it sends one (e.g. "not a PAN card"). */
const outcomeFor = (v) => (v ? { ...OUTCOME[v.route], ...(v.title ? { title: v.title } : {}), ...(v.body ? { body: v.body } : {}) } : null);

const readFile = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Could not read the file.'));
    r.readAsDataURL(file);
  });

export default function StepId() {
  const { draft, update } = useDraft();
  const [cam, setCam] = useState(false);
  const [camReady, setCamReady] = useState(false);
  const [camDenied, setCamDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const fileRef = useRef(null);
  const camRef = useRef(null);
  const v = draft.idCheck;

  const verify = useCallback(
    async (image, fileName) => {
      setBusy(true);
      setError('');
      try {
        // Make sure the application exists on the server (gets its ID and this browser's token).
        const { id, token } = await api.ensureApplication(draft);
        if (id !== draft.id || token !== draft.token) update({ id, token });
        const result = await api.verifyId({ image, fileName, form: draft.personal, id, token });
        update({ idCheck: result });
        setCam(false);
      } catch (e) {
        setError(e.message || 'We couldn’t check this image. Please try again.');
      } finally {
        setBusy(false);
      }
    },
    [draft, update],
  );

  async function takeFile(file) {
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) return setError('Please upload a JPG, PNG or WEBP image.');
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return setError(`The file is larger than ${MAX_UPLOAD_MB} MB.`);
    verify(await readFile(file), file.name);
  }

  const outcome = outcomeFor(v);

  return (
    <>
      <div role="tablist" aria-label="How to add your ID" className="inline-flex gap-1 rounded-xl bg-sunken p-1">
        {[
          [false, 'Upload a photo'],
          [true, 'Use camera'],
        ].map(([isCam, label]) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={cam === isCam}
            onClick={() => {
              setCam(isCam);
              setError('');
            }}
            className={cx('h-9 cursor-pointer rounded-lg border-0 px-4 text-sm font-semibold text-ink', cam === isCam ? 'bg-white shadow-card' : 'bg-transparent')}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-6">
        <div className="min-w-0 flex-[1_1_340px]">
          {cam ? (
            camDenied ? (
              <div className="grid aspect-[1.58] place-items-center rounded-[14px] border border-line bg-page p-6 text-center text-sm text-ink-muted">
                Camera not available. Allow camera access in your browser, or upload a photo instead.
              </div>
            ) : (
              <div className="relative aspect-[1.58] overflow-hidden rounded-[14px] bg-brand">
                <Webcam
                  ref={camRef}
                  audio={false}
                  screenshotFormat="image/jpeg"
                  screenshotQuality={0.92}
                  videoConstraints={{ facingMode: 'environment', width: 1280, height: 810 }}
                  onUserMedia={() => setCamReady(true)}
                  onUserMediaError={() => setCamDenied(true)}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-[8%] rounded-xl border-[3px] border-white shadow-[0_0_0_999px_rgba(13,27,42,0.35)]" aria-hidden="true" />
                <p className="absolute inset-x-0 bottom-2 m-0 text-center text-[13px] text-white">{camReady ? 'Fit the card inside the frame' : 'Starting camera…'}</p>
              </div>
            )
          ) : v ? (
            <IdCard image={v.image} label="Your PAN card photo" />
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                takeFile(e.dataTransfer.files?.[0]);
              }}
              className={cx('flex aspect-[1.58] flex-col items-center justify-center rounded-[14px] border-2 border-dashed p-6 text-center', drag ? 'border-action bg-action-soft' : 'border-line-strong bg-page')}
            >
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="1.5" aria-hidden="true">
                <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
              </svg>
              <div className="mt-3 text-sm font-semibold">
                Drop your PAN card photo here or <TextButton onClick={() => fileRef.current?.click()}>browse</TextButton>
              </div>
              <div className="mt-1 text-xs text-ink-subtle">JPG, PNG or WEBP, up to {MAX_UPLOAD_MB} MB</div>
            </div>
          )}

          <input
            ref={fileRef}
            type="file"
            accept={ACCEPTED.join(',')}
            className="sr-only"
            aria-label="Upload PAN card photo"
            onChange={(e) => {
              takeFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <div className="mt-2.5 flex items-center justify-between gap-3 text-[13px] text-ink-muted">
            <span>PAN card · front</span>
            {cam ? (
              <Button size="md" disabled={!camReady || busy} onClick={() => camRef.current && verify(camRef.current.getScreenshot(), 'camera.jpg')}>
                {busy ? 'Checking…' : 'Capture and check'}
              </Button>
            ) : (
              v && <TextButton onClick={() => fileRef.current?.click()}>Replace photo</TextButton>
            )}
          </div>
        </div>

        <div className="min-w-0 flex-[1_1_300px]" aria-live="polite">
          {busy ? (
            <div className="rounded-xl bg-page p-4">
              <div className="text-base font-bold">Checking your photo…</div>
              <p className="mb-0 mt-1.5 text-sm text-ink-muted">This only takes a few seconds.</p>
            </div>
          ) : outcome ? (
            <>
              <div className={cx('rounded-xl p-4', outcome.bg)}>
                <div className={cx('text-base font-bold', outcome.ink)}>{outcome.title}</div>
                <p className="mb-0 mt-1.5 text-sm leading-5 text-ink">{outcome.body}</p>
              </div>
              {v.route === 'RETAKE' && (
                <Button className="mt-4" onClick={() => fileRef.current?.click()}>
                  Re-upload photo
                </Button>
              )}
            </>
          ) : (
            <div className="rounded-xl bg-page p-4 text-sm leading-5 text-ink-muted">
              <div className="mb-1 text-base font-bold text-ink">Tips for a clear photo</div>
              <ul className="m-0 pl-[18px]">
                <li>Lay the card flat in good, even light</li>
                <li>Keep all four corners inside the frame</li>
                <li>Avoid flash and reflections on the card</li>
              </ul>
            </div>
          )}

          {error && (
            <p role="alert" className="mb-0 mt-3 text-sm text-negative">
              {error}
            </p>
          )}

          <div className="mt-[18px] border-t border-line pt-3.5">
            <div className="mb-2 text-xs font-semibold text-ink-subtle">DEMO · NO REAL ID? TRY A SAMPLE CARD</div>
            <div className="flex flex-wrap gap-2">
              {[
                ['clear', 'Clear'],
                ['blurry', 'Slightly blurry'],
                ['unreadable', 'Very blurry'],
                ['tampered', 'Edited card'],
                ['notpan', 'Not a PAN card'],
              ].map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const card = makeDemoCard(k, draft.personal);
                    verify(card.image, card.fileName);
                  }}
                  className="h-8 cursor-pointer rounded-full border border-line bg-white px-3 text-[13px] font-semibold text-ink-muted hover:border-action hover:text-action disabled:opacity-60"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
