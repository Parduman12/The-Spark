import { useState } from 'react';
import { Button, Select, SparkMark, SendIcon, SrLabel, Textarea, Input, TextButton, cx } from '../ui.jsx';
import { HELP_TOPICS } from '../../services/mockAssistant.js';
import { api } from '../../services/api.js';

function Ticket() {
  const [form, setForm] = useState({ topic: 'ID verification', appId: '', message: '', file: '' });
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const er = {};
    if (form.message.trim().length < 10) er.message = 'Tell us a little more (at least 10 characters).';
    if (form.appId && !/^SPK-\d{6}$/i.test(form.appId.trim())) er.appId = 'Application IDs look like SPK-204817.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    const res = await api.raiseTicket(form);
    setBusy(false);
    setSent(res.ticketId);
    setForm({ topic: 'ID verification', appId: '', message: '', file: '' });
  }

  return (
    <div id="ticket" className="min-w-0 flex-[1_1_380px] rounded-2xl border border-line bg-white p-6">
      <h3 className="mb-1 mt-0 font-display text-xl font-bold leading-7">Raise a ticket</h3>
      <p className="mb-5 mt-0 text-sm text-ink-muted">We reply to the email on your application.</p>
      {sent ? (
        <div className="rounded-xl bg-positive-soft p-5" role="status">
          <div className="text-[15px] font-bold text-positive">Ticket {sent} raised</div>
          <p className="mb-3.5 mt-1.5 text-sm leading-5 text-ink">Keep this number. You’ll get an email when a team member replies.</p>
          <TextButton onClick={() => setSent(null)}>Raise another ticket</TextButton>
        </div>
      ) : (
        <form className="flex flex-col gap-3.5" onSubmit={submit} noValidate>
          <Select label="Topic" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} options={['ID verification', 'Documents', 'Application status', 'Something else']} />
          <Input
            label={<>Application ID <span className="font-normal text-ink-subtle">(optional)</span></>}
            placeholder="SPK-204817"
            value={form.appId}
            error={errors.appId}
            onChange={(e) => setForm({ ...form, appId: e.target.value })}
          />
          <Textarea
            label="What happened?"
            rows={4}
            maxLength={1000}
            placeholder="My ID photo was rejected twice even though it looks clear…"
            value={form.message}
            error={errors.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
          />
          <div className="grid gap-1.5">
            <label htmlFor="tf" className="text-sm font-semibold">
              Attach a screenshot <span className="font-normal text-ink-subtle">(optional)</span>
            </label>
            <input id="tf" type="file" accept="image/png,image/jpeg,image/webp" className="text-sm text-ink-muted" onChange={(e) => setForm({ ...form, file: e.target.files?.[0]?.name ?? '' })} />
          </div>
          <Button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Submit ticket'}</Button>
        </form>
      )}
    </div>
  );
}

export default function HelpSection() {
  const [topic, setTopic] = useState('photo');
  const [thread, setThread] = useState(null); // typed question + answer
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const t = HELP_TOPICS[topic];
  const shown = thread ?? { q: t.q, a: t.a, pts: t.pts };

  async function ask(e) {
    e.preventDefault();
    const q = input.trim();
    if (!q) return;
    setInput('');
    setBusy(true);
    setThread({ q, a: '…', pts: [] });
    const res = await api.help(q);
    setThread({ q, a: res.a, pts: res.pts ?? [] });
    setBusy(false);
  }

  return (
    <section id="help" className="mx-auto max-w-[1200px] px-6 pb-[88px] pt-12">
      <h2 className="m-0 font-display text-[32px] font-bold leading-10 tracking-[-1px] sm:text-[40px] sm:leading-[48px]">Help</h2>
      <p className="mb-8 mt-3 text-lg leading-7 text-ink-muted">Chat with us now, or raise a ticket and we’ll reply by email.</p>
      <div className="flex flex-wrap items-stretch gap-6">
        <div aria-label="Help chat" className="flex min-w-0 flex-[1_1_520px] flex-col overflow-hidden rounded-2xl border border-line bg-white">
          <div className="flex items-center gap-3 border-b border-line px-5 py-4">
            <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-brand">
              <SparkMark size={18} bg="#0F2A47" />
            </span>
            <div className="flex-1">
              <div className="text-[15px] font-bold">Spark help chat</div>
              <div className="text-xs text-positive">● Online · answers from Spark Bank policy</div>
            </div>
          </div>
          <div className="flex min-h-[300px] flex-1 flex-col gap-3 bg-page p-5" aria-live="polite">
            <div className="max-w-[85%] self-start rounded-[4px_14px_14px_14px] border border-line bg-white px-3.5 py-2.5 text-sm leading-5">
              Hi! What can I help you with? Pick a topic or type your question.
            </div>
            <div className="max-w-[85%] self-end rounded-[14px_4px_14px_14px] bg-action px-3.5 py-2.5 text-sm leading-5 text-white">{shown.q}</div>
            <div className="max-w-[85%] self-start rounded-[4px_14px_14px_14px] border border-line bg-white px-3.5 py-3 text-sm leading-5">
              <div className={cx(shown.pts.length && 'mb-1.5')}>{busy ? 'Typing…' : shown.a}</div>
              {shown.pts.length > 0 && (
                <ul className="m-0 pl-[18px] text-ink-muted">
                  {shown.pts.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
            {Object.entries(HELP_TOPICS).map(([k, v]) => (
              <button
                key={k}
                type="button"
                aria-pressed={k === topic && !thread}
                onClick={() => {
                  setTopic(k);
                  setThread(null);
                }}
                className={cx(
                  'h-8 cursor-pointer rounded-full border px-3 text-[13px] font-medium',
                  k === topic && !thread ? 'border-action bg-action-soft text-action' : 'border-line bg-white text-ink-muted hover:border-line-strong',
                )}
              >
                {v.label}
              </button>
            ))}
          </div>
          <form className="flex gap-2 px-4 pb-4" onSubmit={ask}>
            <SrLabel htmlFor="helpmsg">Message</SrLabel>
            <input
              id="helpmsg"
              value={input}
              maxLength={300}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your question…"
              className="h-11 min-w-0 flex-1 rounded-[10px] border border-line-strong bg-white px-3.5 text-[15px] text-ink placeholder:text-ink-subtle"
            />
            <button type="submit" aria-label="Send message" disabled={busy} className="grid size-11 cursor-pointer place-items-center rounded-[10px] border-0 bg-action hover:bg-action-hover disabled:opacity-60">
              <SendIcon />
            </button>
          </form>
        </div>
        <Ticket />
      </div>
    </section>
  );
}
