import { cx } from './ui.jsx';

/** Placeholder card shown when no photo is stored. */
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

export default function IdCard({ image, cameraFrame, label = 'ID photo', dobFlag, children }) {
  return (
    <div role="img" aria-label={label} className="relative aspect-[1.58] overflow-hidden rounded-[14px] border border-line bg-line">
      {image ? <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <CardPlaceholder dobFlag={dobFlag} />}
      {cameraFrame && <div className="absolute inset-[8%] rounded-xl border-[3px] border-white shadow-[0_0_0_999px_rgba(13,27,42,0.35)]" />}
      {children}
    </div>
  );
}
