import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { newApplicationId } from '../services/api.js';

// The in-progress application, saved in the browser so customers can leave and come back.
const KEY = 'spark.draft.v2';
const DraftContext = createContext(null);

const blank = (account = 'savings') => ({
  id: newApplicationId(),
  token: null, // issued by the server in live mode; proves this browser owns the draft
  step: 1,
  account,
  purpose: 'Savings and everyday spending',
  branch: '',
  personal: { name: '', dob: '', gender: '', mobile: '', email: '', pan: '', occupation: '' },
  address: { l1: '', l2: '', city: '', state: '', pin: '', sameAddress: true },
  idCheck: null,
  selfie: { taken: false, image: null, simulated: true },
  prefilled: [],
  confirmed: false,
  submitted: false,
});

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    return d && d.id ? d : blank();
  } catch {
    return blank();
  }
}

export function DraftProvider({ children }) {
  const [draft, setDraft] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(draft));
    } catch {
      // storage full: keep working in memory
    }
  }, [draft]);

  const update = useCallback((patch) => setDraft((d) => ({ ...d, ...(typeof patch === 'function' ? patch(d) : patch) })), []);

  /** Start (or restart) an application, optionally with details from the assistant. */
  const start = useCallback((account, prefill = {}) => {
    setDraft((d) => {
      const base = d.submitted || !d.personal.name ? blank(account) : { ...d, account, step: 1 };
      const prefilled = [...new Set([...(base.prefilled ?? []), ...Object.keys(prefill).filter((k) => prefill[k])])];
      return { ...base, account, personal: { ...base.personal, ...Object.fromEntries(Object.entries(prefill).filter(([, v]) => v)) }, prefilled };
    });
  }, []);

  const reset = useCallback(() => setDraft(blank()), []);

  const value = useMemo(() => ({ draft, update, start, reset }), [draft, update, start, reset]);
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useDraft() {
  const ctx = useContext(DraftContext);
  if (!ctx) throw new Error('useDraft must be used inside DraftProvider');
  return ctx;
}
