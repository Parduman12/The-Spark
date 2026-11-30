import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button, Input, SparkMark } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { USE_MOCK } from '../../config.js';

// Staff sign-in. Not linked from any customer page: staff open /admin directly.
export default function AdminLogin() {
  const { admin, login } = useAuth();
  const navigate = useNavigate();
  const [user, setUser] = useState('');
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (admin) return <Navigate to="/admin" replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(user, pw);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-page text-ink">
      <div className="dark hidden flex-[1_1_40%] flex-col justify-between bg-brand p-10 text-on-brand-muted lg:flex">
        <div className="flex items-center gap-2.5">
          <SparkMark size={32} bg="#16304F" />
          <span className="font-display text-lg font-extrabold text-white">
            Spark Bank <span className="font-semibold text-brass-light">Staff</span>
          </span>
        </div>
        <div>
          <div className="mb-5 h-0.5 w-16 bg-brass" />
          <h2 className="m-0 max-w-[420px] font-display text-[32px] font-bold leading-10 tracking-[-0.5px] text-white">ID verification review</h2>
          <p className="mt-3 max-w-[420px] text-base leading-6">Review IDs the system couldn’t verify automatically. The AI only advises; you make the decision.</p>
        </div>
        <p className="m-0 text-xs">Authorised staff only. All actions are recorded in the audit log.</p>
      </div>

      <div className="flex flex-[1_1_60%] items-center justify-center p-6">
        <form onSubmit={submit} noValidate className="w-full max-w-[400px] rounded-2xl border border-line bg-white p-7 shadow-card">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <SparkMark size={28} />
            <span className="font-display text-base font-extrabold">
              Spark Bank <span className="font-semibold text-brass">Staff</span>
            </span>
          </div>
          <h1 className="m-0 font-display text-2xl font-bold">Staff sign in</h1>
          <p className="mb-6 mt-1.5 text-sm text-ink-muted">Use your staff ID and password.</p>
          <div className="flex flex-col gap-3.5">
            <Input label="Staff ID" autoComplete="username" value={user} onChange={(e) => setUser(e.target.value)} />
            <Input label="Password" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            {error && (
              <p role="alert" className="m-0 rounded-[10px] bg-negative-soft px-3.5 py-2.5 text-sm text-negative">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
          </div>
          {USE_MOCK && <p className="mb-0 mt-5 rounded-[10px] bg-warning-soft px-3.5 py-2.5 text-xs text-warning">Demo mode: any staff ID and password are accepted. The real backend uses JWT sign-in.</p>}
        </form>
      </div>
    </div>
  );
}
