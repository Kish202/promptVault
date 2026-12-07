import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ErrorBanner, Skeleton, StatCard } from '../components/ui.jsx';
import { useAuth, useLiveEvent } from '../context/AuthContext.jsx';
import { api } from '../lib/api';
import { CHART_COLORS, dueLabel, formatDate, formatINR, formatMonth } from '../lib/format';

const rupeeTick = (paise) => `₹${Math.round(paise / 100000)}k`;

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.dashboard().then(setData).catch((e) => setError(e.message));
  }, []);

  useEffect(load, [load]);
  useLiveEvent('group:changed', load);
  useLiveEvent('loan:changed', load);
  useLiveEvent('notification', load);

  if (error) return <ErrorBanner message={error} />;
  if (!data) {
    return (
      <div className="grid gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
        <Skeleton className="h-72 md:col-span-3" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  const { money, bills, loans } = data;
  const net = money.owed - money.owe;
  const loanNet = loans?.net ?? 0;
  const firstName = user.name.split(' ')[0];

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Hi {firstName} 👋</h1>
        <p className="text-slate-500">
          {net === 0
            ? 'You are all settled up across your groups.'
            : net > 0
              ? `Overall, friends owe you ${formatINR(net)}.`
              : `Overall, you owe friends ${formatINR(-net)}.`}{' '}
          {loans?.openCount > 0 && (
            <span>
              {loanNet > 0
                ? `Personal IOUs: people owe you ${formatINR(loans.lent)}.`
                : loanNet < 0
                  ? `Personal IOUs: you owe ${formatINR(loans.borrowed)}.`
                  : 'Personal IOUs are even.'}
            </span>
          )}{' '}
          {bills.overdue.count > 0 && (
            <span className="font-semibold text-rose-600">
              {bills.overdue.count} bill{bills.overdue.count > 1 ? 's are' : ' is'} overdue.
            </span>
          )}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <StatCard label="You are owed" value={formatINR(money.owed)} tone="good" icon="📥" hint={`across ${money.groupCount} groups`} />
        <StatCard label="You owe" value={formatINR(money.owe)} tone={money.owe ? 'bad' : 'neutral'} icon="📤" hint="settle up from a group" />
        <StatCard
          label="Subscriptions"
          value={`${formatINR(bills.monthlyTotal)}/mo`}
          icon="🔁"
          hint={`${formatINR(bills.yearlyTotal)} a year`}
        />
        <StatCard
          label="Due in 7 days"
          value={formatINR(bills.dueThisWeek.amount + bills.overdue.amount)}
          tone={bills.overdue.count ? 'bad' : bills.dueThisWeek.count ? 'warn' : 'neutral'}
          icon="⏰"
          hint={`${bills.dueThisWeek.count} upcoming · ${bills.overdue.count} overdue`}
        />
      </div>

      <div className="grid gap-5 md:gap-6 xl:grid-cols-3">
        <section className="card xl:col-span-2">
          <div className="mb-4 flex items-end justify-between">
            <div>
              <h2 className="text-lg font-bold">Your shared spending</h2>
              <p className="text-sm text-slate-500">Your share of group expenses, last 6 months</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={money.monthly} margin={{ left: -10, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="spend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="month" tickFormatter={formatMonth} tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickFormatter={rupeeTick} tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip formatter={(v) => [formatINR(v), 'Your share']} labelFormatter={formatMonth} />
                <Area type="monotone" dataKey="amount" stroke="#10b981" strokeWidth={2.5} fill="url(#spend)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <h2 className="text-lg font-bold">Where it goes</h2>
          <p className="text-sm text-slate-500">Your share by category</p>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={money.byCategory} dataKey="amount" nameKey="category" innerRadius={45} outerRadius={70} paddingAngle={2}>
                  {money.byCategory.map((c, i) => (
                    <Cell key={c.category} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatINR(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-2 flex flex-col gap-1.5 text-sm">
            {money.byCategory.slice(0, 5).map((c, i) => (
              <li key={c.category} className="flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                <span className="flex-1 text-slate-600">{c.category}</span>
                <span className="font-semibold">{formatINR(c.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {loans && (
        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">Lent & borrowed</h2>
              <p className="text-sm text-slate-500">Personal IOUs, separate from group splits</p>
            </div>
            <Link to="/loans" className="text-sm font-semibold text-brand-600 hover:underline">
              See all
            </Link>
          </div>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            <div className="rounded-xl bg-brand-50 px-4 py-3">
              <p className="text-xs font-semibold text-brand-700">They owe you</p>
              <p className="text-xl font-extrabold text-brand-700">{formatINR(loans.lent)}</p>
            </div>
            <div className="rounded-xl bg-rose-50 px-4 py-3">
              <p className="text-xs font-semibold text-rose-700">You owe them</p>
              <p className="text-xl font-extrabold text-rose-700">{formatINR(loans.borrowed)}</p>
            </div>
            <div className="col-span-2 rounded-xl bg-slate-50 px-4 py-3 md:col-span-1">
              <p className="text-xs font-semibold text-slate-500">Net</p>
              <p className={`text-xl font-extrabold ${loanNet > 0 ? 'text-brand-700' : loanNet < 0 ? 'text-rose-700' : 'text-slate-700'}`}>
                {loanNet === 0 ? 'Even' : formatINR(loanNet, { signed: true })}
              </p>
            </div>
          </div>
          {loans.people.length === 0 ? (
            <p className="py-4 text-center text-slate-500">No personal IOUs yet. Record one from Lent & borrowed.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {loans.people.slice(0, 5).map((p) => (
                <li key={p.name} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-medium">{p.name}</span>
                  <span className={`font-semibold ${p.net > 0 ? 'text-brand-600' : p.net < 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                    {p.net === 0 ? 'even' : p.net > 0 ? `owes you ${formatINR(p.net)}` : `you owe ${formatINR(-p.net)}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="grid gap-5 md:gap-6 xl:grid-cols-2">
        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold">Upcoming bills</h2>
            <Link to="/bills" className="text-sm font-semibold text-brand-600 hover:underline">
              See all
            </Link>
          </div>
          {bills.next30.length === 0 ? (
            <p className="py-6 text-center text-slate-500">Nothing due in the next 30 days.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {bills.next30.slice(0, 6).map((b) => (
                <li key={`${b._id}-${b.date}`} className="flex items-center gap-3 py-2.5">
                  <span
                    className={`w-24 shrink-0 rounded-full px-2.5 py-1 text-center text-xs font-bold ${
                      b.daysLeft < 0
                        ? 'bg-rose-50 text-rose-700'
                        : b.daysLeft <= 3
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {dueLabel(b.daysLeft)}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{b.name}</span>
                  <span className="font-semibold">{formatINR(b.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold">Recent group activity</h2>
            <Link to="/groups" className="text-sm font-semibold text-brand-600 hover:underline">
              Groups
            </Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {money.recent.map((e) => (
              <li key={e._id}>
                <Link to={`/groups/${e.group._id}`} className="flex items-center gap-3 py-2.5 hover:bg-slate-50">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-lg">{e.group.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{e.description}</span>
                    <span className="block text-xs text-slate-500">
                      {e.paidBy._id === user.id ? 'You' : e.paidBy.name.split(' ')[0]} paid {formatINR(e.amount)} ·{' '}
                      {formatDate(e.date)}
                    </span>
                  </span>
                  <span className="text-right text-sm">
                    <span className="block text-xs text-slate-500">your share</span>
                    <span className="font-semibold">{formatINR(e.myShare)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
