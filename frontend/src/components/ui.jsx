import { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router-dom';

export const cx = (...c) => c.filter(Boolean).join(' ');

/* ---------- Brand mark ---------- */
export function SparkMark({ size = 32, bg = '#0F2A47', star = '#D2A85E' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill={bg} />
      <path d="M16 6 L18.2 13.8 L26 16 L18.2 18.2 L16 26 L13.8 18.2 L6 16 L13.8 13.8 Z" fill={star} />
    </svg>
  );
}

export function Logo({ to = '/', size = 32, text = 'text-xl', className, light, suffix }) {
  return (
    <Link to={to} className={cx('flex items-center gap-2.5', light ? 'text-white' : 'text-ink', className)}>
      <SparkMark size={size} bg={light ? '#16304F' : '#0F2A47'} />
      <span className={cx('font-display font-extrabold tracking-[-0.4px]', text)}>
        Spark Bank{suffix && <span className="ml-1 font-semibold text-brass-light">{suffix}</span>}
      </span>
    </Link>
  );
}

/* ---------- Buttons ---------- */
const VARIANTS = {
  primary: 'bg-action text-white hover:bg-action-hover border border-transparent',
  secondary: 'bg-white text-ink border border-line-strong hover:bg-sunken',
  soft: 'bg-action-soft text-action border border-action hover:bg-[#dbe6fb]',
  success: 'bg-positive text-white border border-transparent hover:bg-[#08643f]',
  dangerOutline: 'bg-white text-negative border border-negative hover:bg-negative-soft',
  onBrand: 'bg-white text-brand border border-transparent hover:bg-sunken',
};
const SIZES = { sm: 'h-8 px-3 text-[13px] rounded-lg', md: 'h-10 px-4 text-[15px] rounded-[10px]', lg: 'h-11 px-5 text-[15px] rounded-[10px]', xl: 'h-12 px-5 text-[15px] rounded-[10px]' };

export function Button({ variant = 'primary', size = 'lg', to, className, children, ...props }) {
  const classes = cx(
    'inline-flex cursor-pointer items-center justify-center gap-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
    VARIANTS[variant],
    SIZES[size],
    className,
  );
  if (to) return <Link to={to} className={classes} {...props}>{children}</Link>;
  return <button type="button" className={classes} {...props}>{children}</button>;
}

export function TextButton({ className, children, ...props }) {
  return (
    <button type="button" className={cx('cursor-pointer border-0 bg-transparent p-0 text-sm font-semibold text-action hover:text-action-hover hover:underline', className)} {...props}>
      {children}
    </button>
  );
}

export function CloseButton({ onClick, label = 'Close', dark }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cx('grid size-9 shrink-0 cursor-pointer place-items-center rounded-[10px] border-0 text-lg', dark ? 'bg-brand-2 text-white' : 'bg-sunken text-ink-muted hover:bg-line')}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
    </button>
  );
}

/* ---------- Badges ---------- */
const TONES = {
  positive: 'bg-positive-soft text-positive',
  warning: 'bg-warning-soft text-warning',
  negative: 'bg-negative-soft text-negative',
  action: 'bg-action-soft text-action',
  brass: 'bg-brass-soft text-brass-ink',
  neutral: 'bg-sunken text-ink-muted',
};
export function Badge({ tone = 'neutral', className, children }) {
  return <span className={cx('inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap', TONES[tone], className)}>{children}</span>;
}

/* ---------- Form fields ---------- */
const control = (error, extra) =>
  cx(
    'block w-full rounded-[10px] border bg-white px-3 text-[15px] text-ink placeholder:text-ink-subtle',
    error ? 'border-negative' : 'border-line-strong',
    extra,
  );

export function Field({ label, help, error, badge, children, id, className }) {
  return (
    <div className={cx('grid content-start gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="flex items-center gap-2 text-sm font-semibold">
          {label}
          {badge}
        </label>
      )}
      {children}
      {(error || help) && (
        <span id={`${id}-msg`} className={cx('text-xs leading-4', error ? 'text-negative' : 'text-ink-subtle')}>
          {error || help}
        </span>
      )}
    </div>
  );
}

export function Input({ label, help, error, badge, className, inputClass, highlight, id, ...props }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} help={help} error={error} badge={badge} id={fid} className={className}>
      <input
        id={fid}
        aria-invalid={Boolean(error)}
        aria-describedby={error || help ? `${fid}-msg` : undefined}
        className={control(error, cx('h-11', highlight && 'bg-[#FFFCF5]', inputClass))}
        {...props}
      />
    </Field>
  );
}

export function Select({ label, help, error, options, className, id, ...props }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} help={help} error={error} id={fid} className={className}>
      <select id={fid} aria-invalid={Boolean(error)} className={control(error, 'h-11')} {...props}>
        {options.map((o) => (
          <option key={o.value ?? o} value={o.value ?? o}>
            {o.label ?? o}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function Textarea({ label, help, error, className, id, ...props }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} help={help} error={error} id={fid} className={className}>
      <textarea id={fid} aria-invalid={Boolean(error)} className={control(error, 'resize-y py-2.5 leading-[22px]')} {...props} />
    </Field>
  );
}

export function Checkbox({ checked, onChange, children, className }) {
  return (
    <label className={cx('flex cursor-pointer items-start gap-2.5 text-sm leading-5 text-ink-muted', className)}>
      <input type="checkbox" checked={checked} onChange={onChange} className="mt-px size-[18px] shrink-0 accent-action" />
      <span>{children}</span>
    </label>
  );
}

/* ---------- Modal ---------- */
export function Modal({ label, onClose, children, maxWidth = 'max-w-[640px]', align = 'center' }) {
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [onClose]);

  const drawer = align === 'right';
  return (
    <div
      className={cx('fixed inset-0 z-[100] flex bg-[rgba(13,27,42,0.55)]', drawer ? 'justify-end' : 'items-center justify-center overflow-y-auto p-4')}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={cx(
          'bg-white shadow-raised outline-none',
          drawer ? 'animate-slide-in flex h-dvh w-full max-w-[520px] flex-col' : cx('animate-fade-up max-h-[92vh] w-full overflow-y-auto rounded-2xl p-7', maxWidth),
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function ModalHeader({ title, onClose, children }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        {children}
        <h2 className="m-0 font-display text-2xl font-bold">{title}</h2>
      </div>
      <CloseButton onClick={onClose} />
    </div>
  );
}

/* ---------- Stat bars ---------- */
export function StatBars({ items, labelWidth = 150 }) {
  return (
    <div className="flex flex-col gap-2.5">
      {items.map((m) => (
        <div key={m.label} className="grid items-center gap-3 text-[13px]" style={{ gridTemplateColumns: `${labelWidth}px minmax(0,1fr) 48px` }}>
          <span className="text-ink-muted">{m.label}</span>
          <div className="h-2 overflow-hidden rounded-full bg-line" role="img" aria-label={`${m.label}: ${m.display}`}>
            <div className="h-2 rounded-full transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, m.value))}%`, background: m.color }} />
          </div>
          <span className="num text-right font-semibold">{m.display}</span>
        </div>
      ))}
    </div>
  );
}

export const toneColor = { positive: '#0B7A50', warning: '#9A5800', negative: '#BF3328', action: '#1A56C9', muted: '#808C9F' };

export function SendIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function CheckIcon({ size = 16, color = '#0B7A50', width = 2.5 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function SrLabel({ htmlFor, children }) {
  return (
    <label htmlFor={htmlFor} className="sr-only">
      {children}
    </label>
  );
}
