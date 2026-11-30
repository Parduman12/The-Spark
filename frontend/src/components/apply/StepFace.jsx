import { useRef, useState } from 'react';
import Webcam from 'react-webcam';
import { Button, TextButton } from '../ui.jsx';
import { useDraft } from '../../context/DraftContext.jsx';

export default function StepFace() {
  const { draft, update } = useDraft();
  const camRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [denied, setDenied] = useState(false);
  const s = draft.selfie;

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div role="img" aria-label="Camera preview with face guide" className="relative aspect-[4/3] max-w-[420px] flex-[1_1_320px] overflow-hidden rounded-2xl bg-brand">
        {s.taken && s.image ? (
          <img src={s.image} alt="" className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />
        ) : denied ? (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-on-brand-muted">Camera not available on this device.</div>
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
          {s.taken ? 'Selfie captured' : ready ? 'Fit your face inside the oval' : denied ? '' : 'Starting camera…'}
        </div>
      </div>

      <div className="min-w-0 flex-[1_1_260px]">
        <ul className="mb-5 mt-0 pl-[18px] text-sm leading-6 text-ink-muted">
          <li>Face the light, no hat or sunglasses</li>
          <li>Keep a neutral expression</li>
          <li>We’ll ask you to blink once to check it’s live</li>
        </ul>
        {s.taken ? (
          <div className="flex flex-col items-start gap-3">
            <p className="m-0 rounded-[10px] bg-positive-soft px-3.5 py-2.5 text-sm font-semibold text-positive">Selfie taken. Face match is simulated in this prototype.</p>
            <TextButton onClick={() => update({ selfie: { taken: false, image: null, simulated: true } })}>Retake selfie</TextButton>
          </div>
        ) : s.skipped ? (
          <div className="flex flex-col items-start gap-3">
            <p className="m-0 rounded-[10px] bg-warning-soft px-3.5 py-2.5 text-sm text-warning">You’ll verify your face at a branch. A team member will contact you.</p>
            <TextButton onClick={() => update({ selfie: { ...s, skipped: false } })}>Try the camera again</TextButton>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3">
            <Button
              disabled={!ready}
              onClick={() => {
                const shot = camRef.current?.getScreenshot();
                if (shot) update({ selfie: { taken: true, image: shot, simulated: true } });
              }}
            >
              Take selfie
            </Button>
            <TextButton onClick={() => update({ selfie: { ...s, skipped: true } })}>No camera? Verify at a branch instead</TextButton>
          </div>
        )}
      </div>
    </div>
  );
}
