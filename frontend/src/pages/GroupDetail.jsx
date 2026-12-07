import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AddExpenseModal, { CATEGORY_ICONS } from '../components/AddExpenseModal.jsx';
import { Avatar, AvatarStack, EmptyState, ErrorBanner, Modal, Skeleton, StatCard } from '../components/ui.jsx';
import { useAuth, useLiveEvent } from '../context/AuthContext.jsx';
import { api } from '../lib/api';
import { formatDate, formatINR } from '../lib/format';

function SettleModal({ group, transfer, onClose, onSaved }) {
  const [amount, setAmount] = useState(String(transfer.amount / 100));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const byId = Object.fromEntries(group.members.map((m) => [m._id, m]));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.settle(group._id, { from: transfer.from, to: transfer.to, amount: parseFloat(amount), note: 'Settled in FairShare' });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="Record a payment" onClose={onClose}>
      <form className="flex flex-col gap-5" onSubmit={submit}>
        <div className="flex items-center justify-center gap-4 py-2">
          <div className="flex flex-col items-center gap-1">
            <Avatar user={byId[transfer.from]} size="lg" />
            <span className="text-sm font-semibold">{byId[transfer.from]?.name.split(' ')[0]}</span>
          </div>
          <span className="text-2xl text-slate-400">→</span>
          <div className="flex flex-col items-center gap-1">
            <Avatar user={byId[transfer.to]} size="lg" />
            <span className="text-sm font-semibold">{byId[transfer.to]?.name.split(' ')[0]}</span>
          </div>
        </div>
        <label className="label">
          Amount (₹)
          <input className="field text-center text-2xl font-bold" type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </label>
        <ErrorBanner message={error} />
        <button className="btn-primary py-3" disabled={busy}>
          {busy ? 'Saving…' : 'Mark as paid'}
        </button>
      </form>
    </Modal>
  );
}

function AddMemberModal({ groupId, onClose, onSaved }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.addMember(groupId, email);
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <Modal title="Add someone to this group" onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <label className="label">
          Their FairShare email
          <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="friend@example.com" required autoFocus />
        </label>
        <ErrorBanner message={error} />
        <button className="btn-primary">Add member</button>
      </form>
    </Modal>
  );
}

function ActivityItem({ item, me, groupId, onDeleted }) {
  const [open, setOpen] = useState(false);

  if (item.kind === 'settlement') {
    return (
      <li className="flex items-center gap-3 px-4 py-3 md:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-lg">✅</span>
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold">
            {item.from._id === me ? 'You' : item.from.name.split(' ')[0]} paid {item.to._id === me ? 'you' : item.to.name.split(' ')[0]}
          </p>
          <p className="text-slate-500">{formatDate(item.date)} · settlement</p>
        </div>
        <span className="font-bold text-brand-600">{formatINR(item.amount)}</span>
      </li>
    );
  }

  const myShare = item.shares.find((s) => s.user._id === me)?.amount ?? 0;
  const iPaid = item.paidBy._id === me;
  const mine = iPaid ? item.amount - myShare : -myShare;

  const remove = async () => {
    if (!confirm(`Delete "${item.description}"?`)) return;
    await api.deleteExpense(groupId, item._id);
    onDeleted();
  };

  return (
    <li>
      <button className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50 md:px-5" onClick={() => setOpen((o) => !o)}>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-lg">{CATEGORY_ICONS[item.category] ?? '🧾'}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{item.description}</p>
          <p className="truncate text-sm text-slate-500">
            {iPaid ? 'You' : item.paidBy.name.split(' ')[0]} paid {formatINR(item.amount)} · {formatDate(item.date)}
          </p>
        </div>
        <div className="text-right">
          {mine === 0 ? (
            <span className="text-sm text-slate-400">not involved</span>
          ) : (
            <>
              <span className="block text-xs text-slate-500">{mine > 0 ? 'you lent' : 'you borrowed'}</span>
              <span className={`font-bold ${mine > 0 ? 'text-brand-600' : 'text-rose-600'}`}>{formatINR(Math.abs(mine))}</span>
            </>
          )}
        </div>
      </button>
      {open && (
        <div className="mx-4 mb-3 rounded-xl bg-slate-50 p-3 md:mx-5">
          <p className="mb-2 text-xs font-semibold text-slate-500 uppercase">
            Split {item.splitType === 'equal' ? 'equally' : item.splitType === 'exact' ? 'by exact amounts' : 'by percentage'}
          </p>
          <ul className="flex flex-col gap-1.5">
            {item.shares.map((s) => (
              <li key={s.user._id} className="flex items-center gap-2 text-sm">
                <Avatar user={s.user} size="sm" />
                <span className="flex-1">{s.user._id === me ? 'You' : s.user.name}</span>
                {s.percent != null && <span className="text-slate-400">{s.percent}%</span>}
                <span className="font-semibold">{formatINR(s.amount)}</span>
              </li>
            ))}
          </ul>
          <button className="mt-3 cursor-pointer text-sm font-semibold text-rose-600 hover:underline" onClick={remove}>
            Delete expense
          </button>
        </div>
      )}
    </li>
  );
}

export default function GroupDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [group, setGroup] = useState(null);
  const [activity, setActivity] = useState([]);
  const [balances, setBalances] = useState(null);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);

  const load = useCallback(async () => {
    try {
      const [g, a, b] = await Promise.all([api.group(id), api.activity(id), api.balances(id)]);
      setGroup(g);
      setBalances(b);
      setActivity(
        [
          ...a.expenses.map((e) => ({ ...e, kind: 'expense' })),
          ...a.settlements.map((s) => ({ ...s, kind: 'settlement' })),
        ].sort((x, y) => new Date(y.date) - new Date(x.date)),
      );
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);
  useLiveEvent('group:changed', (e) => e.groupId === id && load());

  const closeAndReload = () => {
    setModal(null);
    load();
  };

  if (error) return <ErrorBanner message={error} />;
  if (!group || !balances) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-20" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  const byId = Object.fromEntries(group.members.map((m) => [m._id, m]));
  const myNet = balances.members.find((m) => m._id === user.id)?.net ?? 0;
  const maxAbs = Math.max(1, ...balances.members.map((m) => Math.abs(m.net)));
  const firstName = (uid) => (uid === user.id ? 'You' : byId[uid]?.name.split(' ')[0]);

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/groups" className="btn-ghost text-lg" aria-label="Back to groups">
            ←
          </Link>
          <span className="grid size-12 place-items-center rounded-2xl bg-white text-2xl shadow-sm md:size-14 md:text-3xl">{group.emoji}</span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{group.name}</h1>
            <div className="mt-1 flex items-center gap-2">
              <AvatarStack users={group.members} max={6} />
              <button className="cursor-pointer text-sm font-semibold text-brand-600 hover:underline" onClick={() => setModal({ type: 'member' })}>
                + Add
              </button>
            </div>
          </div>
        </div>
        <button className="btn-primary w-full md:w-auto" onClick={() => setModal({ type: 'expense' })}>
          + Add expense
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <StatCard label="Total spent" value={formatINR(balances.totalSpent)} icon="💰" hint={`${activity.filter((a) => a.kind === 'expense').length} expenses`} />
        <StatCard
          label="Your balance"
          value={myNet === 0 ? 'Settled' : formatINR(Math.abs(myNet))}
          tone={myNet > 0 ? 'good' : myNet < 0 ? 'bad' : 'neutral'}
          icon={myNet >= 0 ? '📥' : '📤'}
          hint={myNet > 0 ? 'the group owes you' : myNet < 0 ? 'you owe the group' : 'nothing to pay'}
        />
        <div className="col-span-2 md:col-span-1">
          <StatCard
            label="Smart settle-up"
            value={`${balances.simplified.length} payment${balances.simplified.length === 1 ? '' : 's'}`}
            tone="good"
            icon="🧮"
            hint={
              balances.paymentsSaved > 0
                ? `instead of ${balances.direct.length}, saving ${balances.paymentsSaved} transfers`
                : 'already the fewest payments possible'
            }
          />
        </div>
      </div>

      <div className="grid gap-5 md:gap-6 xl:grid-cols-[1fr_420px]">
        <section className="card overflow-hidden p-0 md:p-0">
          <h2 className="border-b border-slate-100 px-4 py-4 text-lg font-bold md:px-5">Activity</h2>
          {activity.length === 0 ? (
            <div className="p-5">
              <EmptyState icon="🧾" title="No expenses yet">
                Add the first expense and FairShare will keep the balances for you.
              </EmptyState>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activity.map((item) => (
                <ActivityItem key={`${item.kind}-${item._id}`} item={item} me={user.id} groupId={group._id} onDeleted={load} />
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-5 md:gap-6">
          <section className="card">
            <h2 className="text-lg font-bold">Settle-up plan</h2>
            <p className="text-sm text-slate-500">The fewest payments that clear every debt in the group.</p>

            {balances.paymentsSaved > 0 && (
              <div className="mt-4 flex items-center gap-3 rounded-xl bg-brand-50 p-3 text-sm">
                <div className="flex items-center gap-2 font-bold">
                  <span className="text-slate-400 line-through">{balances.direct.length}</span>
                  <span className="text-slate-400">→</span>
                  <span className="text-xl text-brand-700">{balances.simplified.length}</span>
                </div>
                <p className="text-brand-800">
                  Paying everyone back directly would take <strong>{balances.direct.length}</strong> transfers. FairShare needs only{' '}
                  <strong>{balances.simplified.length}</strong>.
                </p>
              </div>
            )}

            {balances.simplified.length === 0 ? (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-center font-semibold text-slate-600">Everyone is settled up 🎉</p>
            ) : (
              <ul className="mt-4 flex flex-col gap-2">
                {balances.simplified.map((t) => {
                  const involvesMe = t.from === user.id || t.to === user.id;
                  return (
                    <li
                      key={`${t.from}-${t.to}`}
                      className={`flex items-center gap-3 rounded-xl border p-3 ${involvesMe ? 'border-brand-200 bg-brand-50/50' : 'border-slate-200'}`}
                    >
                      <Avatar user={byId[t.from]} size="sm" />
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="truncate">
                          <strong>{firstName(t.from)}</strong> {t.from === user.id ? 'pay' : 'pays'} <strong>{firstName(t.to)}</strong>
                        </p>
                        <p className="font-bold text-slate-900">{formatINR(t.amount)}</p>
                      </div>
                      <Avatar user={byId[t.to]} size="sm" />
                      <button className="btn-secondary px-3 py-1.5" onClick={() => setModal({ type: 'settle', transfer: t })}>
                        Settle
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card">
            <h2 className="mb-4 text-lg font-bold">Balances</h2>
            <ul className="flex flex-col gap-3">
              {balances.members.map((m) => (
                <li key={m._id} className="flex items-center gap-3">
                  <Avatar user={m} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-sm">
                      <span className="truncate font-medium">{m._id === user.id ? 'You' : m.name}</span>
                      <span className={`font-bold ${m.net > 0 ? 'text-brand-600' : m.net < 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                        {m.net === 0 ? 'settled' : formatINR(m.net, { signed: true })}
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${m.net >= 0 ? 'bg-brand-500' : 'bg-rose-500'}`}
                        style={{ width: `${(Math.abs(m.net) / maxAbs) * 100}%` }}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {balances.byCategory.length > 0 && (
            <section className="card">
              <h2 className="mb-3 text-lg font-bold">Spending by category</h2>
              <ul className="flex flex-col gap-2">
                {balances.byCategory.map((c) => (
                  <li key={c.category} className="flex items-center gap-3 text-sm">
                    <span className="text-lg">{CATEGORY_ICONS[c.category]}</span>
                    <span className="w-28 shrink-0 text-slate-600">{c.category}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${(c.amount / balances.totalSpent) * 100}%` }} />
                    </div>
                    <span className="w-20 text-right font-semibold">{formatINR(c.amount)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {modal?.type === 'expense' && <AddExpenseModal group={group} onClose={() => setModal(null)} onSaved={closeAndReload} />}
      {modal?.type === 'settle' && <SettleModal group={group} transfer={modal.transfer} onClose={() => setModal(null)} onSaved={closeAndReload} />}
      {modal?.type === 'member' && <AddMemberModal groupId={group._id} onClose={() => setModal(null)} onSaved={closeAndReload} />}
    </div>
  );
}
