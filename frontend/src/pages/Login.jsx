import { useState } from 'react';
import { ErrorBanner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const DEMO_ACCOUNTS = [
  { name: 'Aarav', email: 'aarav@demo.com', color: '#10b981' },
  { name: 'Priya', email: 'priya@demo.com', color: '#6366f1' },
];

const FEATURES = [
  {
    icon: '🧮',
    title: 'Split shared costs fairly',
    text: 'Trips, flats, dinners. Split equally, by exact amount or by percentage, and settle everything with the fewest possible payments.',
  },
  {
    icon: '⏰',
    title: 'Never miss a bill again',
    text: 'Track every subscription and bill, get reminded before the due date, and see what they really cost you each year.',
  },
  {
    icon: '🤝',
    title: 'Track money you lent or borrowed',
    text: 'Not every rupee is a group split. Record IOUs with friends, family, or anyone off the app, and log paybacks as they come in.',
  },
  {
    icon: '⚡',
    title: 'Live for everyone',
    text: 'When a friend adds an expense or settles up, your balances and notifications update instantly.',
  },
];

export default function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    run(() => (mode === 'login' ? login({ email: form.email, password: form.password }) : register(form)));
  };

  return (
    <div className="grid min-h-screen bg-white font-sans text-slate-900 lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-linear-to-br from-brand-600 via-brand-700 to-teal-800 p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-white/10 blur-3xl" />
        <div className="flex items-center gap-2.5">
          <span className="relative grid size-10 place-items-center rounded-xl bg-white/15 text-xl">
            💸
            <span className="accent-pip absolute -top-0.5 -right-0.5 ring-2 ring-brand-700" />
          </span>
          <span className="text-2xl font-extrabold tracking-tight">FairShare</span>
        </div>
        <div className="my-auto max-w-lg">
          <h1 className="text-5xl leading-tight font-extrabold tracking-tight">
            Money between friends, finally sorted.
          </h1>
          <span className="mt-4 block h-1 w-12 rounded-full bg-accent-400" />
          <ul className="mt-10 flex flex-col gap-6">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/15 text-xl">{f.icon}</span>
                <div>
                  <h3 className="font-bold">{f.title}</h3>
                  <p className="text-brand-50/80">{f.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="relative grid size-10 place-items-center rounded-xl bg-brand-600 text-xl text-white">
              💸
              <span className="accent-pip absolute -top-0.5 -right-0.5 ring-2 ring-white" />
            </span>
            <span className="text-2xl font-extrabold tracking-tight">FairShare</span>
          </div>

          <h2 className="text-3xl font-extrabold tracking-tight">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
          <p className="mt-1 text-slate-500">
            {mode === 'login' ? 'Log in to see who owes what.' : 'Start splitting and tracking in under a minute.'}
          </p>

          <div className="mt-6 rounded-2xl border border-brand-200 bg-brand-50 p-4">
            <p className="text-sm font-semibold text-brand-800">Try the live demo</p>
            <p className="text-xs text-brand-700">Open one in each browser window to see real-time updates.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((d) => (
                <button
                  key={d.email}
                  className="btn-secondary border-brand-200"
                  disabled={busy}
                  onClick={() => run(() => login({ email: d.email, password: 'demo1234' }))}
                >
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                  {d.name}
                </button>
              ))}
            </div>
          </div>

          <div className="my-6 flex items-center gap-3 text-xs font-semibold text-slate-400 uppercase">
            <span className="h-px flex-1 bg-slate-200" />
            or with email
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <form className="flex flex-col gap-4" onSubmit={submit}>
            {mode === 'register' && (
              <label className="label">
                Full name
                <input className="field" value={form.name} onChange={set('name')} required minLength={2} autoComplete="name" />
              </label>
            )}
            <label className="label">
              Email
              <input className="field" type="email" value={form.email} onChange={set('email')} required autoComplete="email" />
            </label>
            <label className="label">
              Password
              <input
                className="field"
                type="password"
                value={form.password}
                onChange={set('password')}
                required
                minLength={mode === 'register' ? 6 : undefined}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            </label>
            <ErrorBanner message={error} />
            <button className="btn-primary py-3 text-base" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}{' '}
            <button
              className="cursor-pointer font-semibold text-brand-600 hover:underline"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
              }}
            >
              {mode === 'login' ? 'Sign up' : 'Log in'}
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}
