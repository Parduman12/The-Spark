import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, CheckIcon, Logo, SrLabel, StatBars, TextButton, cx } from '../components/ui.jsx';
import HelpSection from '../components/home/HelpSection.jsx';
import OpenAccountModal from '../components/home/OpenAccountModal.jsx';
import ResumeModal from '../components/home/ResumeModal.jsx';
import AssistantDrawer from '../components/home/AssistantDrawer.jsx';
import { ACCOUNTS } from '../config.js';
import { useDraft } from '../context/DraftContext.jsx';

const EXAMPLES = [
  { label: 'I’m a student', q: 'I’m a student and want a savings account' },
  { label: 'First job', q: 'I just started my first job' },
  { label: 'Joint account', q: 'I want to open an account with my parent' },
];

const STEPS = [
  { n: '1', title: 'Tell us what you need', body: 'Chat with the assistant or fill in the form. You get the right account and a document checklist.' },
  { n: '2', title: 'Add your ID', body: 'Upload a photo or use your camera. We check the image quality on the spot.' },
  { n: '3', title: 'We check it', body: 'Clear IDs are verified automatically. Anything unclear goes to a person, never a silent rejection.' },
  { n: '4', title: 'Your account is ready', body: 'We set up your account and tell you exactly how to start using it.' },
];

const SAMPLE_STATS = [
  { label: 'Image sharpness', value: 62, display: '62%', color: '#9A5800' },
  { label: 'Document type match', value: 96, display: '96%', color: '#0B7A50' },
  { label: 'Fields read', value: 83, display: '5 / 6', color: '#1A56C9' },
  { label: 'Details match form', value: 80, display: '4 / 5', color: '#1A56C9' },
];

const TAG_TONE = {
  action: 'bg-action-soft text-action',
  positive: 'bg-positive-soft text-positive',
  brass: 'bg-brass-soft text-brass-ink',
};

function BankIllustration() {
  return (
    <div className="relative min-w-0 flex-[1_1_400px]">
      <svg viewBox="0 0 520 440" role="img" aria-label="Illustration of a Spark Bank branch building" className="block h-auto w-full">
        <rect x="0" y="0" width="520" height="440" rx="24" fill="#16304F" />
        <circle cx="400" cy="96" r="44" fill="#1E3B5E" />
        <rect x="40" y="372" width="440" height="20" rx="4" fill="#2A4668" />
        <rect x="64" y="352" width="392" height="20" rx="4" fill="#CBD6E4" />
        <rect x="88" y="336" width="344" height="16" rx="3" fill="#E7ECF3" />
        <path d="M260 92 L452 172 L68 172 Z" fill="#E7ECF3" />
        <path d="M260 112 L408 164 L112 164 Z" fill="#CBD6E4" />
        <path d="M260 118 L264.5 133.5 L280 138 L264.5 142.5 L260 158 L255.5 142.5 L240 138 L255.5 133.5 Z" fill="#D2A85E" />
        <rect x="76" y="172" width="368" height="22" fill="#FFFFFF" />
        <rect x="76" y="194" width="368" height="6" fill="#B8873B" />
        {[104, 164, 326, 386].map((x) => (
          <rect key={x} x={x} y="212" width="30" height="124" rx="3" fill="#FFFFFF" />
        ))}
        <rect x="222" y="232" width="76" height="104" rx="38" fill="#0F2A47" />
        <rect x="222" y="232" width="76" height="104" rx="38" fill="none" stroke="#D2A85E" strokeWidth="3" />
        <rect x="96" y="200" width="328" height="12" fill="#E7ECF3" />
      </svg>
      <div className="absolute bottom-14 -left-3 flex items-center gap-2.5 rounded-xl bg-white px-3.5 py-3 text-ink shadow-[0_8px_24px_rgba(0,0,0,0.25)]">
        <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-positive-soft">
          <CheckIcon />
        </span>
        <span className="text-[13px] leading-[18px]">
          <b>ID verified</b>
          <br />
          <span className="text-ink-muted">Savings account is ready</span>
        </span>
      </div>
      <div className="absolute right-4 top-5 flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-[13px] font-semibold text-ink shadow-[0_8px_24px_rgba(0,0,0,0.25)]">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1A56C9" strokeWidth="2.5" aria-hidden="true">
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        Secure onboarding
      </div>
    </div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const { start } = useDraft();
  const [modal, setModal] = useState('');
  const [query, setQuery] = useState('');
  const [aiQuery, setAiQuery] = useState('');
  const [account, setAccount] = useState('student');
  const [appId, setAppId] = useState('');
  const [prefill, setPrefill] = useState({}); // details carried over from the assistant chat

  const close = () => setModal('');
  const openAi = (q = query) => {
    setAiQuery(q.trim());
    setModal('ai');
  };
  // Every route to the form goes through the "Open an account" dialog; only its Continue button navigates.
  const chooseAccount = (acc = account, carried = {}) => {
    setAccount(acc);
    setPrefill(carried);
    setModal('open');
  };
  const continueToForm = () => {
    start(account, prefill);
    navigate('/apply');
  };

  return (
    <div className="bg-page text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-md focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>

      {/* ===== Nav ===== */}
      <header className="sticky top-0 z-50 border-b border-line bg-white/95 backdrop-blur-md">
        <nav aria-label="Main" className="mx-auto flex min-h-12 max-w-[1200px] flex-wrap items-center gap-x-8 gap-y-3 px-6 py-3">
          <Logo to="/" />
          <div className="flex flex-auto flex-wrap gap-6 text-[15px] font-medium">
            <a href="#accounts" className="text-ink-muted hover:text-ink">Accounts</a>
            <a href="#how" className="text-ink-muted hover:text-ink">How it works</a>
            <a href="#help" className="text-ink-muted hover:text-ink">Help</a>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a href="#track" className="text-[15px] font-semibold text-ink hover:text-action">Track application</a>
            <Button size="md" onClick={() => setModal('open')}>Open an account</Button>
          </div>
        </nav>
      </header>

      <main id="main">
        {/* ===== Hero ===== */}
        <section id="top" className="dark relative overflow-hidden bg-brand text-white">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-brass" />
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-6 pb-20 pt-[72px]">
            <div className="min-w-0 flex-[1_1_480px]">
              <p className="mb-4 text-sm font-semibold tracking-[0.4px] text-brass-light">SAVINGS ACCOUNTS · OPEN ONLINE</p>
              <h1 className="m-0 font-display text-[40px] font-bold leading-[44px] tracking-[-1px] sm:text-[56px] sm:leading-[60px] sm:tracking-[-1.5px]">
                Open your account in one sitting.
              </h1>
              <p className="mb-7 mt-5 max-w-[520px] text-lg leading-7 text-on-brand-muted">
                Tell our assistant what you need in your own words. It suggests the right account, lists the documents you’ll need, and fills in the form for you.
              </p>
              <form
                className="max-w-[560px] rounded-2xl bg-white p-4 shadow-[0_8px_24px_rgba(0,0,0,0.25)]"
                onSubmit={(e) => {
                  e.preventDefault();
                  openAi();
                }}
              >
                <label htmlFor="ask" className="mb-2 block text-sm font-semibold text-ink">
                  What would you like to open?
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="ask"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    maxLength={300}
                    placeholder="e.g. I’m a student and want a savings account"
                    className="h-12 min-w-0 flex-[1_1_260px] rounded-[10px] border border-line-strong bg-white px-3.5 text-base text-ink placeholder:text-ink-subtle"
                  />
                  <Button type="submit" size="xl">Ask the assistant</Button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {EXAMPLES.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => setQuery(c.q)}
                      className="h-8 cursor-pointer rounded-full border border-line bg-sunken px-3 text-[13px] font-medium text-ink-muted hover:border-line-strong"
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </form>
              <p className="mt-4 text-sm text-on-brand-muted">
                Prefer forms?{' '}
                <TextButton className="!text-white underline" onClick={() => chooseAccount()}>
                  Fill in the application yourself
                </TextButton>
              </p>
            </div>
            <BankIllustration />
          </div>
        </section>

        {/* ===== How it works ===== */}
        <section id="how" className="mx-auto max-w-[1200px] px-6 pb-12 pt-[88px]">
          <h2 className="m-0 font-display text-[32px] font-bold leading-10 tracking-[-1px] sm:text-[40px] sm:leading-[48px]">How it works</h2>
          <p className="mb-10 mt-3 max-w-[640px] text-lg leading-7 text-ink-muted">
            From first question to an active account in four steps, all online. You always know what comes next and why.
          </p>
          <ol className="m-0 flex list-none flex-wrap gap-6 p-0">
            {STEPS.map((s) => (
              <li key={s.n} className="min-w-0 flex-[1_1_240px] rounded-2xl border border-line bg-white p-6 shadow-card">
                <div className="num grid size-9 place-items-center rounded-full bg-action-soft text-[15px] font-bold text-action">{s.n}</div>
                <h3 className="mb-2 mt-5 font-display text-xl font-bold leading-7">{s.title}</h3>
                <p className="m-0 text-[15px] leading-[22px] text-ink-muted">{s.body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-8 flex flex-wrap items-center gap-12 rounded-2xl border border-line bg-white p-6 sm:p-10">
            <div className="min-w-0 flex-[1_1_420px]">
              <p className="mb-3 text-sm font-semibold tracking-[0.4px] text-action">STEPS 2–3 IN DETAIL · SMART ID VERIFICATION</p>
              <h3 className="m-0 font-display text-[28px] font-bold leading-9 tracking-[-0.5px] sm:text-[32px] sm:leading-10">Every ID photo judged by the same rules</h3>
              <p className="mb-7 mt-4 text-base leading-6 text-ink-muted">
                Upload a photo of your ID or take one with your camera. We check how clear it is, read the details and match them to your application. If the photo can’t be read, you’ll know straight away and why.
              </p>
              <div className="flex flex-col gap-3">
                {[
                  ['Verified', 'text-positive', 'bg-positive-soft', 'Clear photo, genuine ID, details match. You move on to the next step.'],
                  ['Staff review', 'text-warning', 'bg-warning-soft', 'Readable but unclear, or details don’t match. A Spark Bank team member checks it and decides.'],
                  ['Retake photo', 'text-negative', 'bg-negative-soft', 'Too blurry to read. We tell you straight away so you can upload a clearer photo.'],
                ].map(([tag, ink, bg, text]) => (
                  <div key={tag} className={cx('flex items-start gap-3.5 rounded-[10px] px-4 py-3.5', bg)}>
                    <span className={cx('flex-none rounded-md bg-white px-2 py-0.5 text-xs font-bold', ink)}>{tag}</span>
                    <span className="text-sm leading-5">{text}</span>
                  </div>
                ))}
              </div>
            </div>
            <div aria-label="Example photo quality check" className="min-w-0 flex-[1_1_380px] rounded-2xl border border-line bg-page p-5">
              <div className="mb-3.5 flex items-center justify-between">
                <span className="text-sm font-semibold">PAN card · front</span>
                <span className="rounded-md bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">Staff review</span>
              </div>
              <div aria-hidden="true" className="relative h-[200px] overflow-hidden rounded-xl bg-line">
                <div className="absolute left-5 top-5 h-[22px] w-[110px] rounded bg-[#B8C2D0]" />
                <div className="absolute left-5 top-[60px] h-20 w-16 rounded-md bg-[#B8C2D0]" />
                <div className="absolute left-[100px] top-16 h-3 w-40 rounded-sm bg-[#B8C2D0]" />
                <div className="absolute left-[100px] top-[88px] h-3 w-[120px] rounded-sm bg-[#B8C2D0]" />
                <div className="absolute left-[100px] top-[112px] h-3 w-[140px] rounded-sm bg-[#B8C2D0]" />
                <div className="absolute -bottom-10 -right-[30px] h-40 w-[220px] rounded-full bg-[radial-gradient(closest-side,rgba(191,51,40,0.55),rgba(224,160,74,0.35)_55%,rgba(224,160,74,0)_100%)]" />
              </div>
              <p className="mb-4 mt-2 text-xs text-ink-subtle">Heatmap: blur detected in the lower-right corner</p>
              <StatBars items={SAMPLE_STATS} labelWidth={140} />
            </div>
          </div>
        </section>

        {/* ===== Accounts ===== */}
        <section id="accounts" className="mx-auto max-w-[1200px] px-6 py-12">
          <h2 className="mb-8 mt-0 font-display text-[32px] font-bold leading-10 tracking-[-1px] sm:text-[40px] sm:leading-[48px]">Choose an account</h2>
          <div className="flex flex-wrap gap-6">
            {ACCOUNTS.map((a) => (
              <article key={a.id} className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 rounded-2xl border border-line bg-white p-7 shadow-card">
                <span className={cx('self-start rounded-md px-2 py-0.5 text-xs font-semibold', TAG_TONE[a.tone])}>{a.tag}</span>
                <h3 className="mb-0 mt-1 font-display text-2xl font-bold leading-8">{a.name}</h3>
                <p className="m-0 text-[15px] leading-[22px] text-ink-muted">{a.body}</p>
                <dl className="my-2 grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-xs text-ink-subtle">Interest</dt>
                    <dd className="num m-0 mt-0.5 font-semibold">{a.rate}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-subtle">Minimum balance</dt>
                    <dd className="num m-0 mt-0.5 font-semibold">{a.min}</dd>
                  </div>
                </dl>
                <Button className="mt-auto" onClick={() => chooseAccount(a.id)}>
                  Open this account
                </Button>
                <div className="flex justify-center gap-2 text-sm text-ink-subtle">
                  <TextButton
                    onClick={() => {
                      setAccount(a.id);
                      openAi(`I'd like to open a ${a.name}`);
                    }}
                  >
                    Apply with AI
                  </TextButton>
                  <span aria-hidden="true">·</span>
                  <TextButton onClick={() => chooseAccount(a.id)}>Fill the form manually</TextButton>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ===== Already applied ===== */}
        <section id="track" className="mx-auto max-w-[1200px] px-6 pb-12 pt-6">
          <form
            className="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-action-soft p-6 sm:p-8"
            onSubmit={(e) => {
              e.preventDefault();
              setModal('resume');
            }}
          >
            <div className="min-w-0 flex-[1_1_320px]">
              <h2 className="m-0 font-display text-2xl font-bold leading-8">Already applied?</h2>
              <p className="mb-0 mt-1.5 text-[15px] text-ink-muted">Enter your application ID to see its status and continue from where you left off.</p>
            </div>
            <div className="flex min-w-0 flex-[1_1_380px] flex-wrap justify-end gap-2">
              <SrLabel htmlFor="appid">Application ID</SrLabel>
              <input
                id="appid"
                value={appId}
                onChange={(e) => setAppId(e.target.value)}
                placeholder="Application ID, e.g. SPK-204817"
                className="h-11 min-w-0 flex-[1_1_240px] rounded-[10px] border border-line-strong bg-white px-3.5 text-[15px] text-ink placeholder:text-ink-subtle"
              />
              <Button type="submit">Continue application</Button>
            </div>
          </form>
        </section>

        <HelpSection />
      </main>

      {/* ===== Footer (no staff links: the staff area is not reachable from the customer site) ===== */}
      <footer className="dark bg-brand text-on-brand-muted">
        <div className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-8 px-6 py-12">
          <div className="min-w-0 flex-[1_1_320px]">
            <Logo to="/" light size={28} text="text-lg" />
            <p className="mb-0 mt-4 max-w-[380px] text-[13px] leading-5">
              Spark Bank is a fictional bank built for a hackathon by team The Spark: Dushyant, Parduman and Himanshu. All data is synthetic.
            </p>
          </div>
          <div className="flex flex-wrap gap-12 text-sm">
            <div className="flex flex-col gap-2.5">
              <span className="font-semibold text-white">Accounts</span>
              <a href="#accounts" className="text-on-brand-muted hover:text-white">Savings</a>
              <a href="#accounts" className="text-on-brand-muted hover:text-white">Student savings</a>
              <a href="#accounts" className="text-on-brand-muted hover:text-white">Salary account</a>
            </div>
            <div className="flex flex-col gap-2.5">
              <span className="font-semibold text-white">Help</span>
              <a href="#help" className="text-on-brand-muted hover:text-white">Chat with us</a>
              <a href="#ticket" className="text-on-brand-muted hover:text-white">Raise a ticket</a>
              <a href="#track" className="text-on-brand-muted hover:text-white">Continue application</a>
            </div>
          </div>
        </div>
      </footer>

      {modal === 'open' && (
        <OpenAccountModal
          account={account}
          setAccount={setAccount}
          appId={appId}
          setAppId={setAppId}
          onClose={close}
          onAi={() => openAi(query)}
          onForm={continueToForm}
          onResume={() => setModal('resume')}
        />
      )}
      {modal === 'resume' && <ResumeModal appId={appId} onClose={close} onContinue={() => navigate('/apply')} />}
      {modal === 'ai' && (
        <AssistantDrawer
          initialQuery={aiQuery}
          defaultAccount={account}
          onClose={close}
          onCompare={() => chooseAccount()}
          onUseForm={(acc, carried) => chooseAccount(acc, carried)}
        />
      )}
    </div>
  );
}
