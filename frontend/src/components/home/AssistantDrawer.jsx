import { useEffect, useRef, useState } from 'react';
import { Modal, SendIcon, SparkMark, SrLabel, cx } from '../ui.jsx';
import { ACCOUNTS, accountName } from '../../config.js';
import { api } from '../../services/api.js';

function Bubble({ from, children, wide, flagged }) {
  const user = from === 'user';
  return (
    <div
      className={cx(
        'animate-fade-up px-3.5 py-2.5 text-sm leading-5',
        user ? 'max-w-[88%] self-end rounded-[14px_4px_14px_14px] bg-action text-white' : 'self-start rounded-[4px_14px_14px_14px] border border-line bg-white',
        !user && (wide ? 'w-[92%] max-w-[92%] p-3.5' : 'max-w-[88%]'),
      )}
    >
      <span className="sr-only">{user ? 'You: ' : 'Assistant: '}</span>
      {children}
      {flagged && <div className="mt-1.5 text-xs font-semibold text-warning">{flagged === 'injection' ? 'Blocked by a safety check' : 'Outside onboarding topics'}</div>}
    </div>
  );
}

export default function AssistantDrawer({ initialQuery, defaultAccount, onClose, onCompare, onUseForm }) {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState('');
  const [inputError, setInputError] = useState('');
  const [rec, setRec] = useState(null); // { account, occupation, checklist, citations }
  const [confirmed, setConfirmed] = useState(false);
  const [checks, setChecks] = useState({});
  const listRef = useRef(null);
  const sentInitial = useRef(false);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [items, busy, rec, confirmed]);

  async function send(text) {
    const q = text.trim();
    if (!q) {
      setInputError('Type a question first.');
      return;
    }
    if (q.length > 400) {
      setInputError('Please keep it under 400 characters.');
      return;
    }
    setInputError('');
    setInput('');
    // Give the assistant the conversation so far and where the customer is in the flow,
    // so short replies like "done" or "yes" are understood.
    const history = items
      .filter((m) => m.text)
      .slice(-10)
      .map((m) => ({ role: m.from === 'user' ? 'user' : 'assistant', text: m.kind === 'suggest' ? `${m.text} Suggested: ${accountName(m.account)}.` : m.text }));
    const context = {
      account: rec?.account ?? null,
      confirmed,
      checklist: rec ? rec.checklist.map((c) => ({ label: c.label, ready: Boolean(checks[c.k]) })) : [],
    };
    setItems((m) => [...m, { from: 'user', text: q }]);
    setBusy(true);
    try {
      const res = await api.chat(q, { history, context });
      // Only show a new suggestion card when the suggested account actually changes.
      if (res.account && res.account !== rec?.account) {
        setRec(res);
        setConfirmed(false);
        setChecks(Object.fromEntries(res.checklist.map((c) => [c.k, c.k === 'cam'])));
        setItems((m) => [...m, { from: 'bot', kind: 'suggest', text: res.reply, account: res.account, citations: res.citations }]);
      } else {
        setItems((m) => [...m, { from: 'bot', text: res.reply, flagged: res.flagged }]);
      }
    } catch {
      setItems((m) => [...m, { from: 'bot', text: 'Sorry, I couldn’t answer just now. You can still fill in the form yourself.' }]);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (initialQuery && !sentInitial.current) {
      sentInitial.current = true;
      send(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const list = rec?.checklist ?? [];
  const ready = list.filter((c) => checks[c.k]).length;
  const all = list.length > 0 && ready === list.length;
  const acc = rec ? ACCOUNTS.find((a) => a.id === rec.account) : null;
  const continueRef = useRef(null);

  // When everything is ticked, say what to do next and bring the Continue button into view.
  const announced = useRef(false);
  useEffect(() => {
    if (!all) {
      announced.current = false;
      return;
    }
    if (announced.current) return;
    announced.current = true;
    setItems((m) => [...m, { from: 'bot', text: 'All set, you have everything ready. Press “Continue application” below and I’ll open the form with your account type filled in.' }]);
    setTimeout(() => continueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 150);
  }, [all]);

  return (
    <Modal label="AI onboarding assistant" onClose={onClose} align="right">
      <div className="dark flex items-center gap-3 bg-brand px-5 py-4 text-white">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-brass-light">
          <svg width="16" height="16" viewBox="0 0 32 32"><path d="M16 4 L18.6 13.4 L28 16 L18.6 18.6 L16 28 L13.4 18.6 L4 16 L13.4 13.4 Z" fill="#0F2A47" /></svg>
        </span>
        <div className="flex-1">
          <div className="text-base font-bold">Onboarding assistant</div>
          <div className="text-xs text-on-brand-muted">AI · answers from Spark Bank policy only</div>
        </div>
        <button
          type="button"
          onClick={() => onUseForm(rec?.account ?? defaultAccount, { occupation: rec?.occupation })}
          className="h-8 cursor-pointer rounded-lg border border-on-brand-muted bg-transparent px-2.5 text-[13px] font-semibold text-white hover:bg-brand-2"
        >
          Use form
        </button>
        <button type="button" aria-label="Close assistant" onClick={onClose} className="grid size-8 cursor-pointer place-items-center rounded-lg border-0 bg-brand-2 text-white">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>

      <div ref={listRef} className="flex flex-1 flex-col gap-3.5 overflow-y-auto bg-page p-5" aria-live="polite">
        <Bubble from="bot">Hi, I’m the Spark onboarding assistant. Tell me a little about yourself and what you’d like to open.</Bubble>

        {items.map((m, i) =>
          m.kind === 'suggest' ? (
            <Bubble key={i} from="bot" wide>
              <div>
                {m.text} The <b>{accountName(m.account)}</b> fits best:
              </div>
              <ul className="mb-3 mt-2 pl-[18px] text-ink-muted">
                {ACCOUNTS.find((a) => a.id === m.account).why.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
              {i === items.length - 1 || items.slice(i + 1).every((x) => x.kind !== 'suggest') ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmed) return;
                      setConfirmed(true);
                      setItems((m) => [...m, { kind: 'checklist' }]);
                    }}
                    aria-pressed={confirmed}
                    className={cx('h-8 cursor-pointer rounded-lg border-0 px-3 text-[13px] font-semibold', confirmed ? 'bg-positive text-white' : 'bg-action text-white hover:bg-action-hover')}
                  >
                    {confirmed ? '✓ Selected' : 'Yes, this one'}
                  </button>
                  <button type="button" onClick={onCompare} className="h-8 cursor-pointer rounded-lg border border-line-strong bg-white px-3 text-[13px] font-semibold text-ink hover:bg-sunken">
                    Compare accounts
                  </button>
                </div>
              ) : null}
              {m.citations?.length > 0 && <div className="mt-2.5 text-xs text-ink-subtle">Based on policy {m.citations.join(', ')}</div>}
            </Bubble>
          ) : m.kind === 'checklist' ? (
            // Only the latest checklist is shown (a new account suggestion replaces it).
            rec && confirmed && i === items.map((x) => x.kind).lastIndexOf('checklist') ? (
              <Bubble key={i} from="bot" wide>
                <div className="mb-2.5">Before we start, please tick what you have ready:</div>
                <div className="flex flex-col gap-1.5">
                  {list.map((c) => {
                    const on = !!checks[c.k];
                    return (
                      <label key={c.k} className={cx('flex cursor-pointer items-center gap-2.5 rounded-[10px] border px-3 py-2.5', on ? 'border-positive bg-positive-soft' : 'border-line bg-white')}>
                        <input type="checkbox" checked={on} onChange={() => setChecks({ ...checks, [c.k]: !on })} className="m-0 size-[18px] accent-positive" />
                        <span className="flex-1">
                          <b className="font-semibold">{c.label}</b> <span className="text-ink-subtle">· {c.hint}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <div className="mt-3 text-[13px] text-ink-muted">
                  Then we’ll verify: <b>ID photo check</b> → <b>face match</b>.
                </div>
              </Bubble>
            ) : null
          ) : (
            <Bubble key={i} from={m.from} flagged={m.flagged}>
              {m.text}
            </Bubble>
          ),
        )}

        {busy && (
          <div className="flex items-center gap-1 self-start rounded-[4px_14px_14px_14px] border border-line bg-white px-4 py-3">
            <span className="sr-only">Assistant is typing</span>
            {[0, 150, 300].map((d) => (
              <span key={d} className="size-1.5 animate-bounce rounded-full bg-line-strong" style={{ animationDelay: `${d}ms` }} />
            ))}
          </div>
        )}

      </div>

      {/* Application summary pinned above the message box, so "Continue" is always visible. */}
      {rec && confirmed && (
        <div ref={continueRef} className="dark relative border-t border-line bg-brand px-5 py-3.5 text-white">
          <div className="absolute inset-x-5 top-0 h-0.5 bg-brass" />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-on-brand-muted">
                Your application · <span className="num">{ready} of {list.length} ready</span>
              </div>
              <div className="truncate font-display text-base font-bold">{acc.name}</div>
            </div>
            <button
              type="button"
              disabled={!all}
              onClick={() => onUseForm(rec.account, { occupation: rec.occupation })}
              className={cx('h-10 shrink-0 rounded-[10px] border-0 px-4 text-sm font-semibold', all ? 'cursor-pointer bg-white text-brand hover:bg-sunken' : 'cursor-not-allowed bg-brand-2 text-on-brand-muted')}
            >
              {all ? 'Continue application' : 'Tick all items'}
            </button>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-brand-2">
            <div className="h-1 rounded-full bg-[#3BBF8A] transition-[width]" style={{ width: `${Math.round((ready / list.length) * 100)}%` }} />
          </div>
        </div>
      )}

      <form
        className="flex gap-2 border-t border-line px-4 py-3"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <SrLabel htmlFor="aimsg">Message the assistant</SrLabel>
        <input
          id="aimsg"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            if (inputError) setInputError('');
          }}
          placeholder="Ask about accounts, documents or verification…"
          className="h-11 min-w-0 flex-1 rounded-[10px] border border-line-strong px-3.5 text-[15px] text-ink placeholder:text-ink-subtle"
        />
        <button type="submit" aria-label="Send" disabled={busy} className="grid size-11 cursor-pointer place-items-center rounded-[10px] border-0 bg-action hover:bg-action-hover disabled:opacity-60">
          <SendIcon />
        </button>
      </form>
      <p className="m-0 px-4 pb-3 text-xs text-ink-subtle">
        {inputError ? <span className="text-negative">{inputError}</span> : 'The assistant guides you. Final checks follow bank rules, and a person reviews any unclear case.'}
      </p>
    </Modal>
  );
}
