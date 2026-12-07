import { useCallback, useEffect, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { EmptyState, ErrorBanner, Modal, Skeleton, StatCard } from '../components/ui.jsx';
import { useLiveEvent } from '../context/AuthContext.jsx';
import { api } from '../lib/api';
import { CHART_COLORS, dueLabel, formatDate, formatINR, todayISO } from '../lib/format';

export const BILL_ICONS = {
  Streaming: '📺',
  Utilities: '💡',
  'Phone & Internet': '📶',
  Software: '💻',
  Fitness: '🏋️',
  Insurance: '🛡️',
  Rent: '🏠',
  Education: '🎓',
  Other: '🧾',
};

const STATUS_STYLES = {
  overdue: 'bg-rose-100 text-rose-700',
  due_soon: 'bg-amber-100 text-amber-800',
  upcoming: 'bg-slate-100 text-slate-600',
};

const CYCLE_LABEL = { weekly: '/wk', monthly: '/mo', quarterly: '/qtr', yearly: '/yr' };

function BillModal({ bill, meta, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    name: bill?.name ?? '',
    amount: bill ? String(bill.amount / 100) : '',
    cycle: bill?.cycle ?? 'monthly',
    category: bill?.category ?? 'Streaming',
    nextDueDate: bill ? new Date(bill.nextDueDate).toISOString().slice(0, 10) : todayISO(),
    reminderDaysBefore: bill?.reminderDaysBefore ?? 3,
    autopay: bill?.autopay ?? false,
  }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const body = {
      ...form,
      amount: parseFloat(form.amount),
      reminderDaysBefore: Number(form.reminderDaysBefore),
      nextDueDate: new Date(form.nextDueDate).toISOString(),
    };
    try {
      await (bill ? api.updateBill(bill._id, body) : api.createBill(body));
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={bill ? `Edit ${bill.name}` : 'Track a new bill'} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <label className="label">
          Name
          <input className="field" value={form.name} onChange={set('name')} placeholder="Netflix, electricity, gym…" required maxLength={60} autoFocus />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="label">
            Amount (₹)
            <input className="field" type="number" min="1" step="0.01" inputMode="decimal" value={form.amount} onChange={set('amount')} required />
          </label>
          <label className="label">
            Repeats
            <select className="field capitalize" value={form.cycle} onChange={set('cycle')}>
              {meta.cycles.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="label">
            Category
            <select className="field" value={form.category} onChange={set('category')}>
              {meta.categories.map((c) => (
                <option key={c} value={c}>
                  {BILL_ICONS[c]} {c}
                </option>
              ))}
            </select>
          </label>
          <label className="label">
            Next due
            <input className="field" type="date" value={form.nextDueDate} onChange={set('nextDueDate')} required />
          </label>
          <label className="label">
            Remind me
            <select className="field" value={form.reminderDaysBefore} onChange={set('reminderDaysBefore')}>
              {[0, 1, 2, 3, 5, 7, 14].map((d) => (
                <option key={d} value={d}>
                  {d === 0 ? 'On the day' : `${d} day${d === 1 ? '' : 's'} before`}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 self-end pb-2.5 text-sm font-medium text-slate-700">
            <input type="checkbox" className="size-4 accent-brand-600" checked={form.autopay} onChange={set('autopay')} />
            Autopay is on
          </label>
        </div>
        <ErrorBanner message={error} />
        <button className="btn-primary py-3" disabled={busy}>
          {busy ? 'Saving…' : bill ? 'Save changes' : 'Start tracking'}
        </button>
      </form>
    </Modal>
  );
}

function BillRow({ bill, onPay, onEdit, onDelete }) {
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 md:flex-nowrap md:px-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-lg">{BILL_ICONS[bill.category] ?? '🧾'}</span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 truncate font-semibold">
          {bill.name}
          {bill.autopay && <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700 uppercase">autopay</span>}
        </p>
        <p className="text-sm text-slate-500">
          {formatINR(bill.amount)}
          {CYCLE_LABEL[bill.cycle]} · due {formatDate(bill.nextDueDate)}
        </p>
      </div>
      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_STYLES[bill.status]}`}>{dueLabel(bill.daysLeft)}</span>
      <div className="flex w-full gap-1 md:w-auto">
        <button className="btn-secondary flex-1 px-3 py-1.5 md:flex-none" onClick={() => onPay(bill)}>
          Mark paid
        </button>
        <button className="btn-ghost" onClick={() => onEdit(bill)} aria-label={`Edit ${bill.name}`}>
          ✏️
        </button>
        <button className="btn-ghost" onClick={() => onDelete(bill)} aria-label={`Delete ${bill.name}`}>
          🗑️
        </button>
      </div>
    </li>
  );
}

export default function Bills() {
  const [bills, setBills] = useState(null);
  const [insights, setInsights] = useState(null);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('all');

  const load = useCallback(async () => {
    try {
      const [b, i] = await Promise.all([api.bills(), api.billInsights()]);
      setBills(b);
      setInsights(i);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
    api.billMeta().then(setMeta).catch(() => {});
  }, [load]);
  useLiveEvent('notification', (n) => n.link === '/bills' && load());

  const pay = async (bill) => {
    await api.payBill(bill._id);
    load();
  };
  const remove = async (bill) => {
    if (!confirm(`Stop tracking ${bill.name}?`)) return;
    await api.deleteBill(bill._id);
    load();
  };
  const saved = () => {
    setEditing(null);
    load();
  };

  if (error) return <ErrorBanner message={error} />;
  if (!bills || !insights) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-12 w-72" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((k) => (
            <Skeleton key={k} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  const shown = filter === 'all' ? bills : bills.filter((b) => b.status === filter);
  const counts = {
    all: bills.length,
    overdue: bills.filter((b) => b.status === 'overdue').length,
    due_soon: bills.filter((b) => b.status === 'due_soon').length,
  };

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Bills & subscriptions</h1>
          <p className="text-slate-500">Never miss a due date. FairShare reminds you before every bill.</p>
        </div>
        <button className="btn-primary w-full md:w-auto" onClick={() => setEditing('new')} disabled={!meta}>
          + Track a bill
        </button>
      </div>

      {bills.length === 0 ? (
        <EmptyState icon="📅" title="No bills tracked yet">
          Add your subscriptions and recurring bills to see what they really cost you each month.
        </EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            <StatCard label="Every month" value={formatINR(insights.monthlyTotal)} icon="📆" hint={`${insights.count} recurring bills`} />
            <StatCard label="Every year" value={formatINR(insights.yearlyTotal)} icon="📈" hint="if nothing changes" />
            <StatCard
              label="Due this week"
              value={formatINR(insights.dueThisWeek.amount)}
              tone={insights.dueThisWeek.count ? 'warn' : 'neutral'}
              icon="⏰"
              hint={`${insights.dueThisWeek.count} bill${insights.dueThisWeek.count === 1 ? '' : 's'}`}
            />
            <StatCard
              label="Overdue"
              value={formatINR(insights.overdue.amount)}
              tone={insights.overdue.count ? 'bad' : 'good'}
              icon={insights.overdue.count ? '🚨' : '✅'}
              hint={insights.overdue.count ? `${insights.overdue.count} need attention` : 'all caught up'}
            />
          </div>

          {insights.biggest && (
            <div className="card flex items-center gap-4 border-brand-200 bg-gradient-to-r from-brand-50 to-white">
              <span className="text-3xl">💡</span>
              <p className="text-sm text-slate-700 md:text-base">
                <strong>{insights.biggest.name}</strong> is your biggest recurring cost at{' '}
                <strong>{formatINR(insights.biggest.monthlyCost)}/month</strong>, which is {Math.round(insights.biggest.share * 100)}% of everything
                you pay. That's <strong>{formatINR(insights.biggest.monthlyCost * 12)}</strong> a year.
              </p>
            </div>
          )}

          <div className="grid gap-5 md:gap-6 xl:grid-cols-[1fr_400px]">
            <section className="card overflow-hidden p-0 md:p-0">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 md:px-5">
                <h2 className="text-lg font-bold">Your bills</h2>
                <div className="flex rounded-lg bg-slate-100 p-1 text-sm">
                  {[
                    ['all', 'All'],
                    ['overdue', 'Overdue'],
                    ['due_soon', 'This week'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setFilter(id)}
                      className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold transition ${
                        filter === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {label} <span className="text-slate-400">{counts[id]}</span>
                    </button>
                  ))}
                </div>
              </div>
              {shown.length === 0 ? (
                <p className="p-8 text-center text-slate-500">Nothing here 🎉</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {shown.map((b) => (
                    <BillRow key={b._id} bill={b} onPay={pay} onEdit={setEditing} onDelete={remove} />
                  ))}
                </ul>
              )}
            </section>

            <div className="flex flex-col gap-5 md:gap-6">
              <section className="card">
                <h2 className="text-lg font-bold">Where the money goes</h2>
                <p className="text-sm text-slate-500">Monthly cost by category</p>
                <div className="h-52">
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={insights.byCategory} dataKey="amount" nameKey="category" innerRadius={55} outerRadius={85} paddingAngle={2}>
                        {insights.byCategory.map((c, i) => (
                          <Cell key={c.category} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => formatINR(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="flex flex-col gap-1.5 text-sm">
                  {insights.byCategory.map((c, i) => (
                    <li key={c.category} className="flex items-center gap-2">
                      <span className="size-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                      <span className="flex-1 text-slate-600">{c.category}</span>
                      <span className="font-semibold">{formatINR(c.amount)}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="card">
                <div className="mb-3 flex items-baseline justify-between">
                  <h2 className="text-lg font-bold">Next 30 days</h2>
                  <span className="text-sm font-semibold text-slate-600">{formatINR(insights.next30Total)}</span>
                </div>
                <ol className="relative flex flex-col gap-3 border-l-2 border-slate-100 pl-4">
                  {insights.next30.map((o) => (
                    <li key={`${o._id}-${o.date}`} className="relative flex items-center gap-3 text-sm">
                      <span
                        className={`absolute -left-[23px] size-3 rounded-full ring-4 ring-white ${
                          o.daysLeft < 0 ? 'bg-rose-500' : o.daysLeft <= 7 ? 'bg-amber-500' : 'bg-slate-300'
                        }`}
                      />
                      <span className="w-14 shrink-0 font-semibold text-slate-500">{formatDate(o.date)}</span>
                      <span className="min-w-0 flex-1 truncate">
                        {BILL_ICONS[o.category]} {o.name}
                      </span>
                      <span className="font-semibold">{formatINR(o.amount)}</span>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          </div>
        </>
      )}

      {editing && meta && <BillModal bill={editing === 'new' ? null : editing} meta={meta} onClose={() => setEditing(null)} onSaved={saved} />}
    </div>
  );
}
