import { useEffect, useRef, useState } from 'react';
import { cx } from './ui.jsx';

// Draws the blur heatmap: only blurry tiles get colour (amber → red), softened like a heat glow.
function paint(canvas, heatmap) {
  const W = 320;
  const H = 200;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const rows = heatmap.length;
  const cols = heatmap[0].length;
  heatmap.forEach((row, r) =>
    row.forEach((blur, c) => {
      if (blur == null || blur < 0.3) return;
      const t = Math.min(1, (blur - 0.3) / 0.6);
      ctx.fillStyle = t > 0.55 ? `rgba(191,51,40,${0.25 + t * 0.4})` : `rgba(224,160,74,${0.2 + t * 0.45})`;
      ctx.fillRect((c * W) / cols, (r * H) / rows, W / cols + 1, H / rows + 1);
    }),
  );
}

/** Placeholder card used when no real image is stored (sample cases). */
function CardPlaceholder({ dobFlag }) {
  return (
    <>
      <div className="absolute left-[6%] top-[10%] h-[9%] w-[36%] rounded bg-[#B8C2D0]" />
      <div className="absolute left-[6%] top-[28%] h-[44%] w-[20%] rounded-md bg-[#B8C2D0]" />
      <div className="absolute left-[32%] top-[32%] h-[6%] w-[50%] rounded-sm bg-[#B8C2D0]" />
      <div className={cx('absolute left-[32%] top-[45%] h-[6%] w-[38%] rounded-sm', dobFlag ? 'bg-[#E0A04A]' : 'bg-[#B8C2D0]')} />
      <div className="absolute left-[32%] top-[58%] h-[6%] w-[44%] rounded-sm bg-[#B8C2D0]" />
    </>
  );
}

export default function IdCard({ image, heatmap, blob, showHeat = true, cameraFrame, label = 'ID photo', dobFlag, children }) {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (showHeat && heatmap && canvasRef.current) paint(canvasRef.current, heatmap);
  }, [showHeat, heatmap, ready]);

  return (
    <div role="img" aria-label={label} className="relative aspect-[1.58] overflow-hidden rounded-[14px] border border-line bg-line">
      {image ? (
        <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" onLoad={() => setReady(true)} />
      ) : (
        <CardPlaceholder dobFlag={dobFlag} />
      )}

      {showHeat && image && heatmap && (
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" style={{ filter: 'blur(14px)' }} aria-hidden="true" />
      )}

      {showHeat && !image && blob && (
        <div
          className="pointer-events-none absolute h-[90%] w-[60%] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            left: `${blob.x}%`,
            top: `${blob.y}%`,
            width: blob.size ?? '60%',
            height: blob.size ? blob.size : '90%',
            background: 'radial-gradient(closest-side, rgba(191,51,40,0.55), rgba(224,160,74,0.3) 55%, rgba(224,160,74,0) 100%)',
          }}
        />
      )}

      {cameraFrame && <div className="absolute inset-[8%] rounded-xl border-[3px] border-white shadow-[0_0_0_999px_rgba(13,27,42,0.35)]" />}
      {children}
    </div>
  );
}
