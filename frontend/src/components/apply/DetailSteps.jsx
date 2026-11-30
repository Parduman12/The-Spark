import { useRef, useState } from 'react';
import { Checkbox, Input, Select, TextButton, cx } from '../ui.jsx';
import { ACCOUNTS, MAX_UPLOAD_MB, PAN_PATTERN } from '../../config.js';
import { useDraft } from '../../context/DraftContext.jsx';

const STATES = ['Andhra Pradesh', 'Delhi', 'Gujarat', 'Karnataka', 'Kerala', 'Maharashtra', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'West Bengal'];

function ageFrom(dob) {
  const d = new Date(dob);
  const t = new Date();
  let a = t.getFullYear() - d.getFullYear();
  if (t < new Date(t.getFullYear(), d.getMonth(), d.getDate())) a--;
  return a;
}

export function validatePersonal(p) {
  const e = {};
  if (!/^[A-Za-z][A-Za-z .'-]{1,79}$/.test(p.name.trim())) e.name = 'Enter your full name as it appears on your PAN card.';
  if (!p.dob) e.dob = 'Enter your date of birth.';
  else if (ageFrom(p.dob) < 18) e.dob = 'You must be 18 or older to open an account online.';
  else if (ageFrom(p.dob) > 110) e.dob = 'Check your date of birth.';
  if (!p.gender) e.gender = 'Choose an option.';
  if (!/^[6-9]\d{9}$/.test(p.mobile)) e.mobile = 'Enter a 10-digit mobile number.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) e.email = 'Enter a valid email address.';
  if (!PAN_PATTERN.test(p.pan)) e.pan = 'PAN is 10 characters: 5 letters, 4 digits, 1 letter.';
  if (!p.occupation) e.occupation = 'Choose your occupation.';
  return e;
}

export function validateAddress(a) {
  const e = {};
  if (a.l1.trim().length < 5) e.l1 = 'Enter your house or flat number and street.';
  if (!a.city.trim()) e.city = 'Enter your city.';
  if (!a.state) e.state = 'Choose your state.';
  if (!/^[1-9]\d{5}$/.test(a.pin)) e.pin = 'Enter a 6-digit PIN code.';
  if (!a.proofFile) e.proofFile = 'Upload one address proof.';
  return e;
}

export function StepAccount() {
  const { draft, update } = useDraft();
  return (
    <>
      <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Account type">
        {ACCOUNTS.map((a) => {
          const on = a.id === draft.account;
          return (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => update({ account: a.id })}
              className={cx('flex-[1_1_200px] cursor-pointer rounded-xl border-2 p-[18px] text-left', on ? 'border-action bg-action-soft' : 'border-line bg-white hover:border-line-strong')}
            >
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-ink">{a.name}</span>
                <span className={cx('box-border size-[18px] rounded-full border-2', on ? 'border-action bg-action shadow-[inset_0_0_0_3px_#fff]' : 'border-line bg-white')} />
              </div>
              <div className="mt-1.5 text-[13px] leading-[19px] text-ink-muted">{a.formBody}</div>
            </button>
          );
        })}
      </div>
      <div className="mt-6 flex flex-wrap gap-4">
        <Select
          className="flex-[1_1_260px]"
          label="Main use of the account"
          value={draft.purpose}
          onChange={(e) => update({ purpose: e.target.value })}
          options={['Savings and everyday spending', 'Receiving salary', 'Scholarship or education fees']}
        />
        <Input className="flex-[1_1_260px]" label="Home branch city" placeholder="e.g. New Delhi" value={draft.branch} maxLength={60} onChange={(e) => update({ branch: e.target.value })} />
      </div>
    </>
  );
}

const AiTag = () => <span className="rounded-md bg-brass-soft px-1.5 py-px text-[11px] font-semibold text-brass-ink">Filled by assistant</span>;

export function StepPersonal({ errors, setErrors }) {
  const { draft, update } = useDraft();
  const p = draft.personal;
  const set = (k, fmt) => (e) => {
    const v = fmt ? fmt(e.target.value) : e.target.value;
    update({ personal: { ...p, [k]: v }, prefilled: draft.prefilled.filter((x) => x !== k) });
    if (errors[k]) setErrors({ ...errors, [k]: undefined });
  };
  const ai = (k) => draft.prefilled.includes(k);
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-[18px]">
      <Input className="flex-[1_1_100%]" label="Full name (as on PAN)" placeholder="Aarav Sharma" autoComplete="name" value={p.name} onChange={set('name')} error={errors.name} badge={ai('name') && <AiTag />} highlight={ai('name')} />
      <Input className="flex-[1_1_200px]" label="Date of birth" type="date" max={new Date().toISOString().slice(0, 10)} value={p.dob} onChange={set('dob')} error={errors.dob} help="Must match your PAN card" />
      <Select className="flex-[1_1_200px]" label="Gender" value={p.gender} onChange={set('gender')} error={errors.gender} options={[{ value: '', label: 'Select' }, 'Female', 'Male', 'Other', 'Prefer not to say']} />
      <Input className="flex-[1_1_240px]" label="Mobile number" inputMode="numeric" maxLength={10} autoComplete="tel-national" placeholder="98XXXXXXXX" value={p.mobile} onChange={set('mobile', (v) => v.replace(/\D/g, ''))} error={errors.mobile} help="We’ll send a one-time code to verify it" />
      <Input className="flex-[1_1_240px]" label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={p.email} onChange={set('email')} error={errors.email} help="Your outcome and statements go here" />
      <Input
        className="flex-[1_1_200px]"
        label="PAN number"
        placeholder="ABCDE1234F"
        maxLength={10}
        autoComplete="off"
        inputClass="uppercase"
        value={p.pan}
        onChange={set('pan', (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
        error={errors.pan}
        help="10 characters: 5 letters, 4 digits, 1 letter"
      />
      <Select
        className="flex-[1_1_240px]"
        label={<>Occupation {ai('occupation') && <AiTag />}</>}
        value={p.occupation}
        onChange={set('occupation')}
        error={errors.occupation}
        options={[{ value: '', label: 'Select' }, 'Student', 'Salaried', 'Self-employed', 'Retired', 'Other']}
      />
      <p className="m-0 flex-[1_1_100%] rounded-[10px] bg-warning-soft px-3.5 py-2.5 text-[13px] text-warning">
        Prototype: use made-up details and a made-up PAN in the right format. Never enter real personal data.
      </p>
    </div>
  );
}

export function StepAddress({ errors, setErrors }) {
  const { draft, update } = useDraft();
  const a = draft.address;
  const fileRef = useRef(null);
  const [drag, setDrag] = useState(false);
  const set = (k, fmt) => (e) => {
    update({ address: { ...a, [k]: fmt ? fmt(e.target.value) : e.target.value } });
    if (errors[k]) setErrors({ ...errors, [k]: undefined });
  };
  const takeFile = (file) => {
    if (!file) return;
    if (!/^(image\/(jpeg|png)|application\/pdf)$/.test(file.type)) return setErrors({ ...errors, proofFile: 'Upload a JPG, PNG or PDF.' });
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return setErrors({ ...errors, proofFile: `The file is larger than ${MAX_UPLOAD_MB} MB.` });
    update({ address: { ...a, proofFile: file.name } });
    setErrors({ ...errors, proofFile: undefined });
  };
  return (
    <>
      <div className="flex flex-wrap gap-x-4 gap-y-[18px]">
        <Input className="flex-[1_1_100%]" label="House / flat and street" placeholder="Flat 12, Green Park Apartments" autoComplete="address-line1" value={a.l1} onChange={set('l1')} error={errors.l1} />
        <Input className="flex-[1_1_100%]" label="Area or landmark (optional)" placeholder="Near metro station" autoComplete="address-line2" value={a.l2} onChange={set('l2')} />
        <Input className="flex-[1_1_200px]" label="City" placeholder="New Delhi" autoComplete="address-level2" value={a.city} onChange={set('city')} error={errors.city} />
        <Select className="flex-[1_1_200px]" label="State" value={a.state} onChange={set('state')} error={errors.state} options={[{ value: '', label: 'Select' }, ...STATES]} />
        <Input className="flex-[1_1_140px]" label="PIN code" inputMode="numeric" maxLength={6} placeholder="110016" autoComplete="postal-code" value={a.pin} onChange={set('pin', (v) => v.replace(/\D/g, ''))} error={errors.pin} help="6 digits" />
      </div>
      <Checkbox className="mt-5" checked={a.sameAddress} onChange={() => update({ address: { ...a, sameAddress: !a.sameAddress } })}>
        My permanent address is the same
      </Checkbox>
      <div className="mt-6 flex flex-wrap items-stretch gap-4">
        <Select className="flex-[1_1_220px]" label="Address proof" value={a.proofType} onChange={set('proofType')} options={['Aadhaar card', 'Electricity bill (last 3 months)', 'Passport']} />
        <div className="grid flex-[2_1_320px] gap-1.5">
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
            className={cx('flex items-center gap-3.5 rounded-xl border-2 border-dashed p-[18px]', errors.proofFile ? 'border-negative bg-negative-soft' : drag ? 'border-action bg-action-soft' : 'border-line-strong bg-page')}
          >
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="1.5" aria-hidden="true">
              <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
            </svg>
            <div className="flex-1">
              {a.proofFile ? (
                <div className="text-sm font-semibold">
                  {a.proofFile} · <TextButton onClick={() => fileRef.current?.click()}>replace</TextButton>
                </div>
              ) : (
                <div className="text-sm font-semibold">
                  Drop the file here or <TextButton onClick={() => fileRef.current?.click()}>browse</TextButton>
                </div>
              )}
              <div className="text-xs text-ink-subtle">JPG, PNG or PDF, up to {MAX_UPLOAD_MB} MB</div>
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,application/pdf" className="sr-only" aria-label="Upload address proof" onChange={(e) => takeFile(e.target.files?.[0])} />
          </div>
          {errors.proofFile && <span className="text-xs text-negative">{errors.proofFile}</span>}
        </div>
      </div>
    </>
  );
}
