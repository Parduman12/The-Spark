import { Button, Modal, ModalHeader, SrLabel, TextButton, cx } from '../ui.jsx';
import { ACCOUNTS } from '../../config.js';

export default function OpenAccountModal({ account, setAccount, appId, setAppId, onClose, onAi, onForm, onResume }) {
  return (
    <Modal label="Open an account" onClose={onClose}>
      <ModalHeader title="Open an account" onClose={onClose} />

      <p className="mb-2.5 mt-[18px] text-sm font-semibold">1. Which account?</p>
      <div className="flex flex-wrap gap-2.5">
        {ACCOUNTS.map((a) => {
          const on = a.id === account;
          return (
            <button
              key={a.id}
              type="button"
              aria-pressed={on}
              onClick={() => setAccount(a.id)}
              className={cx('flex-[1_1_160px] cursor-pointer rounded-xl border-2 p-3.5 text-left', on ? 'border-action bg-action-soft' : 'border-line bg-white hover:border-line-strong')}
            >
              <div className="text-[15px] font-bold text-ink">{a.name}</div>
              <div className="mt-0.5 text-[13px] text-ink-muted">{a.short}</div>
            </button>
          );
        })}
      </div>

      <p className="mb-0 mt-4 text-sm text-ink-muted">
        Not sure which account fits you? <TextButton onClick={onAi}>Discuss it with our AI assistant first</TextButton>
      </p>

      <div className="mt-5 flex justify-end">
        <Button onClick={onForm}>Continue to application</Button>
      </div>

      <form
        className="mt-6 border-t border-line pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          onResume();
        }}
      >
        <p className="mb-2.5 mt-0 text-sm font-semibold">Already applied? Continue where you left off</p>
        <div className="flex flex-wrap gap-2">
          <SrLabel htmlFor="appid2">Application ID</SrLabel>
          <input
            id="appid2"
            value={appId}
            onChange={(e) => setAppId(e.target.value)}
            placeholder="Application ID, e.g. SPK-204817"
            className="h-11 min-w-0 flex-[1_1_220px] rounded-[10px] border border-line-strong px-3 text-[15px] text-ink placeholder:text-ink-subtle"
          />
          <Button type="submit" variant="secondary">Continue</Button>
        </div>
      </form>
    </Modal>
  );
}
