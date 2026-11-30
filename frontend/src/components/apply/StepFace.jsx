import { useRef, useState } from 'react';
import Webcam from 'react-webcam';
import { Button, TextButton } from '../ui.jsx';
import { MAX_UPLOAD_MB } from '../../config.js';
import { useDraft } from '../../context/DraftContext.jsx';
import { api } from '../../services/api.js';

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

const readFile = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Could not read the file.'));
    r.readAsDataURL(file);
  });

export default function StepFace() {
  const { draft, update } = useDraft();
  const camRef = useRef(null);
  const fileRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { ok, title, body }
  const s = draft.selfie;

  /** Store the selfie on the server (private), where staff compare it with the ID photo. */
  async function send(image, fileName) {
    setBusy(true);
    setMessage(null);
    try {
      const { id, token } = await api.ensureApplication(draft);
      if (id !== draft.id || token !== draft.token) update({ id, token });
      const res = await api.uploadSelfie({ image, fileName, id, token });
      setMessage({ ok: res.accepted, title: res.title, body: res.body });
      update({ selfie: res.accepted ? { taken: true, skipped: false, image, simulated: false } : { taken: false, skipped: false, image: null, simulated: false } });
    } catch (e) {
      setMessage({ ok: false, title: 'Couldn’t upload your selfie', body: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function takeFile(file) {
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) return setMessage({ ok: false, title: 'Unsupported file', body: 'Please choose a JPG, PNG or WEBP photo.' });
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return setMessage({ ok: false, title: 'File too large', body: `The photo is larger than ${MAX_UPLOAD_MB} MB.` });
    send(await readFile(file), file.name);
  }

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div role="img" aria-label="Camera preview with face guide" className="relative aspect-[4/3] max-w-[420px] flex-[1_1_320px] overflow-hidden rounded-2xl bg-brand">
        {s.taken && s.image ? (
          <img src={s.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : denied ? (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-on-brand-muted">Camera not available here. Upload a selfie photo instead.</div>
        ) : (
          <Webcam
            ref={camRef}
            audio={false}
            mirrored
            screenshotFormat="image/jpeg"
            videoConstraints={{ facingMode: 'user', width: 640, height: 480 }}
            onUserMedia={() => setReady(true)}
            onUserMediaError={() => setDenied(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute left-1/2 top-1/2 h-[78%] w-[46%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-[3px] border-dashed border-brass-light" aria-hidden="true" />
        <div className="absolute inset-x-0 bottom-3 text-center text-[13px] text-white">
          {busy ? 'Uploading your selfie…' : s.taken ? 'Selfie saved' : ready ? 'Fit your face inside the oval' : denied ? '' : 'Starting camera…'}
        </div>
      </div>

      <div className="min-w-0 flex-[1_1_260px]" aria-live="polite">
        <ul className="mb-5 mt-0 pl-[18px] text-sm leading-6 text-ink-muted">
          <li>Face the light, no hat, mask or sunglasses</li>
          <li>Only your face in the frame</li>
          <li>A team member compares it with your ID photo</li>
        </ul>

        {message && (
          <div className={`mb-4 rounded-[10px] px-3.5 py-2.5 text-sm ${message.ok ? 'bg-positive-soft' : 'bg-negative-soft'}`}>
            <div className={`font-semibold ${message.ok ? 'text-positive' : 'text-negative'}`}>{message.title}</div>
            <div className="mt-0.5 text-ink">{message.body}</div>
          </div>
        )}

        {s.taken ? (
          <TextButton
            onClick={() => {
              update({ selfie: { taken: false, skipped: false, image: null, simulated: false } });
              setMessage(null);
            }}
          >
            Retake selfie
          </TextButton>
        ) : s.skipped ? (
          <div className="flex flex-col items-start gap-3">
            <p className="m-0 rounded-[10px] bg-warning-soft px-3.5 py-2.5 text-sm text-warning">You’ll verify your face at a branch. A team member will contact you.</p>
            <TextButton onClick={() => update({ selfie: { ...s, skipped: false } })}>Take a selfie instead</TextButton>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3">
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!ready || busy}
                onClick={() => {
                  const shot = camRef.current?.getScreenshot();
                  if (shot) send(shot, 'selfie-camera.jpg');
                }}
              >
                {busy ? 'Uploading…' : 'Take selfie'}
              </Button>
              <Button variant="secondary" disabled={busy} onClick={() => fileRef.current?.click()}>
                Upload a photo
              </Button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPTED.join(',')}
              capture="user"
              className="sr-only"
              aria-label="Upload a selfie photo"
              onChange={(e) => {
                takeFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <TextButton onClick={() => update({ selfie: { ...s, skipped: true } })}>No camera? Verify at a branch instead</TextButton>
          </div>
        )}
      </div>
    </div>
  );
}
