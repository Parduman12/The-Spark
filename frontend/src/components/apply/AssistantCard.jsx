import { useState } from 'react';
import { STEP_TIPS } from '../../services/mockAssistant.js';
import { api } from '../../services/api.js';

const ACCOUNT_TIP = {
  student: 'You told me you’re a student, so Student Savings has no minimum balance.',
  salary: 'A Salary Account has zero balance while your employer credits your salary.',
  savings: 'A Savings Account works for most people with a PAN card and address proof.',
};

export default function AssistantCard({ step, account, onClose }) {
  const [q, setQ] = useState('');
  const [answer, setAnswer] = useState(null);
  const [busy, setBusy] = useState(false);
  const tip = step === 1 ? ACCOUNT_TIP[account] : STEP_TIPS[step - 1];

  async function ask(e) {
    e.preventDefault();
    const text = q.trim();
    if (!text) return;
    setBusy(true);
    setQ('');
    const res = await api.help(text);
    setAnswer({ q: text, ...res });
    setBusy(false);
  }

  return (
    <aside aria-label="Assistant" className="min-w-0 max-w-[320px] flex-[1_1_280px] overflow-hidden rounded-2xl border border-line bg-white max-lg:max-w-none">
      <div className="flex items-center justify-between bg-brand px-4 py-3.5 text-white">
        <span className="text-[15px] font-bold">Assistant</span>
        <button type="button" aria-label="Close assistant" onClick={onClose} className="grid size-7 cursor-pointer place-items-center rounded-lg border-0 bg-brand-2 text-white">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <div className="flex flex-col gap-2.5 p-4 text-sm leading-5" aria-live="polite">
        <div className="rounded-[10px] bg-page px-3 py-2.5">{tip}</div>
        {answer && (
          <div className="rounded-[10px] border border-line px-3 py-2.5">
            <div className="mb-1 text-xs font-semibold text-ink-subtle">You asked: {answer.q}</div>
            <div>{answer.a}</div>
            {answer.pts?.length > 0 && (
              <ul className="mb-0 mt-1 pl-4 text-ink-muted">
                {answer.pts.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        <form onSubmit={ask}>
          <input
            aria-label="Ask the assistant"
            value={q}
            maxLength={300}
            onChange={(e) => setQ(e.target.value)}
            placeholder={busy ? 'Thinking…' : 'Ask about this step…'}
            disabled={busy}
            className="h-10 w-full rounded-[10px] border border-line-strong px-3 text-sm placeholder:text-ink-subtle"
          />
        </form>
      </div>
    </aside>
  );
}
