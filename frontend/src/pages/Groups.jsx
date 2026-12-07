import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AvatarStack, EmptyState, ErrorBanner, Modal, Skeleton } from '../components/ui.jsx';
import { useLiveEvent } from '../context/AuthContext.jsx';
import { api } from '../lib/api';
import { formatINR } from '../lib/format';

const EMOJIS = ['👥', '🏖️', '🏠', '✈️', '🍕', '🎉', '💼', '🏔️'];

function BalancePill({ amount }) {
  if (amount === 0) return <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-600">Settled up</span>;
  return amount > 0 ? (
    <span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-700">You get {formatINR(amount)}</span>
  ) : (
    <span className="rounded-full bg-rose-50 px-3 py-1 text-sm font-semibold text-rose-700">You owe {formatINR(-amount)}</span>
  );
}

function CreateGroupModal({ onClose }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', emoji: '👥', emails: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const memberEmails = form.emails.split(/[\s,]+/).filter(Boolean);
      const { group, notFound } = await api.createGroup({ name: form.name, emoji: form.emoji, memberEmails });
      if (notFound.length) alert(`Group created. These people don't have an account yet: ${notFound.join(', ')}`);
      navigate(`/groups/${group._id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="New group" onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <label className="label">
          Group name
          <input
            className="field"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Manali trip, Flat 4B"
            required
            maxLength={60}
          />
        </label>
        <div className="label">
          Icon
          <div className="flex flex-wrap gap-2">
            {EMOJIS.map((emoji) => (
              <button
                type="button"
                key={emoji}
                onClick={() => setForm({ ...form, emoji })}
                className={`grid size-11 cursor-pointer place-items-center rounded-xl border text-xl transition ${
                  form.emoji === emoji ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
        <label className="label">
          Invite by email
          <textarea
            className="field"
            rows={2}
            value={form.emails}
            onChange={(e) => setForm({ ...form, emails: e.target.value })}
            placeholder="priya@demo.com, rohan@demo.com"
          />
          <span className="text-xs font-normal text-slate-500">Separate with commas. You can add more people later.</span>
        </label>
        <ErrorBanner message={error} />
        <button className="btn-primary" disabled={busy}>
          {busy ? 'Creating…' : 'Create group'}
        </button>
      </form>
    </Modal>
  );
}

export default function Groups() {
  const [groups, setGroups] = useState(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    api.groups().then(setGroups).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  useLiveEvent('group:changed', load);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Split expenses</h1>
          <p className="text-slate-500">Trips, flatmates, office lunches: everyone pays their fair share.</p>
        </div>
        <button className="btn-primary" onClick={() => setCreating(true)}>
          + New group
        </button>
      </div>

      <ErrorBanner message={error} />

      {!groups ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <EmptyState icon="👥" title="No groups yet">
          Create a group for your next trip or your flat and start adding expenses.
        </EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((g) => (
            <Link key={g._id} to={`/groups/${g._id}`} className="card flex flex-col gap-4 transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start gap-3">
                <span className="grid size-12 place-items-center rounded-2xl bg-slate-100 text-2xl">{g.emoji}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-lg font-bold">{g.name}</h2>
                  <p className="text-sm text-slate-500">
                    {g.members.length} members · {g.expenseCount} expenses
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <AvatarStack users={g.members} />
                <BalancePill amount={g.myBalance} />
              </div>
              <div className="border-t border-slate-100 pt-3 text-sm text-slate-500">
                Total spent <strong className="text-slate-900">{formatINR(g.totalSpent)}</strong>
              </div>
            </Link>
          ))}
        </div>
      )}

      {creating && <CreateGroupModal onClose={() => setCreating(false)} />}
    </div>
  );
}
