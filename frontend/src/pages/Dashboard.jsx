import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Avatar, ErrorBanner, Skeleton } from '../components/ui.jsx';
import { useAuth, useLiveEvent } from '../context/AuthContext.jsx';
import { api } from '../lib/api';
import { CHART_COLORS, dueLabel, formatDate, formatINR, formatMonth } from '../lib/format';

const rupeeTick = (paise) => {
  const k = (paise ?? 0) / 100000;
  if (k >= 10) return `₹${Math.round(k)}k`;
  return `₹${k.toFixed(1)}k`;
};

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

function Metric({ label, value, hint, tone = 'slate' }) {
  const tones = {
    slate: 'text-slate-900',
    good: 'text-emerald-600',
    bad: 'text-rose-600',
    warn: 'text-amber-600',
  };
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] md:p-5">
      <p className="text-[13px] font-medium tracking-wide text-slate-500">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tracking-tight md:text-[28px] ${tones[tone]}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

function SectionHead({ title, sub, to, link }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900">
          <span className="h-3 w-1 rounded-full bg-accent-400" />
          {title}
        </h2>
        {sub && <p className="mt-0.5 text-sm text-slate-500">{sub}</p>}
      </div>
      {to && (
        <Link to={to} className="shrink-0 text-sm font-medium text-slate-500 transition hover:text-slate-900">
          {link ?? 'View all'}
        </Link>
      )}
    </div>
  );
}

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
      <div className="flex flex-col gap-5">
        <Skeleton className="h-52 rounded-3xl" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-3xl" />
      </div>
    );
  }

  const { money, bills, loans } = data;
  const net = money.owed - money.owe;
  const loanNet = loans?.net ?? 0;
  const firstName = user.name.split(' ')[0];
  const dueSoon = bills.dueThisWeek.amount + bills.overdue.amount;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 md:gap-6">
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 px-5 py-6 text-white md:px-8 md:py-8">
        <span className="absolute inset-y-0 left-0 w-1 bg-accent-400" />
        <div className="pointer-events-none absolute -top-24 -right-10 size-72 rounded-full bg-accent-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/4 size-72 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-medium text-white/55">
              {greeting()}, {firstName}
            </p>
            <p className="mt-5 text-xs font-medium tracking-[0.18em] text-white/40 uppercase">Net across groups</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight md:text-5xl">
              {net === 0 ? 'Settled up' : formatINR(Math.abs(net))}
            </p>
            <p className="mt-2 max-w-md text-sm text-white/55">
              {net === 0
                ? 'Nothing outstanding in your groups.'
                : net > 0
                  ? 'Friends owe you this after every split and settlement.'
                  : 'This is what you still need to pay back in groups.'}
              {bills.overdue.count > 0 && (
                <span className="font-medium text-rose-300">
                  {' '}
                  {bills.overdue.count} bill{bills.overdue.count > 1 ? 's' : ''} overdue.
                </span>
              )}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 md:min-w-80">
            <div className="rounded-2xl bg-white/8 px-4 py-3 ring-1 ring-white/10">
              <p className="text-xs text-white/45">You are owed</p>
              <p className="mt-1 text-lg font-semibold text-emerald-300">{formatINR(money.owed)}</p>
            </div>
            <div className="rounded-2xl bg-white/8 px-4 py-3 ring-1 ring-white/10">
              <p className="text-xs text-white/45">You owe</p>
              <p className="mt-1 text-lg font-semibold text-rose-300">{formatINR(money.owe)}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <Metric label="Groups" value={money.groupCount} hint="active circles" />
        <Metric
          label="Subscriptions"
          value={`${formatINR(bills.monthlyTotal)}`}
          hint={`${formatINR(bills.yearlyTotal)} / year`}
        />
        <Metric
          label="Due this week"
          value={formatINR(dueSoon)}
          tone={bills.overdue.count ? 'bad' : bills.dueThisWeek.count ? 'warn' : 'slate'}
          hint={`${bills.dueThisWeek.count} upcoming · ${bills.overdue.count} overdue`}
        />
        <Metric
          label="Personal IOUs"
          value={loans ? (loanNet === 0 ? 'Even' : formatINR(Math.abs(loanNet))) : '—'}
          tone={!loans || loanNet === 0 ? 'slate' : loanNet > 0 ? 'good' : 'bad'}
          hint={loanNet > 0 ? 'people owe you' : loanNet < 0 ? 'you owe people' : 'no open IOUs'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] md:p-6 lg:col-span-2">
          <SectionHead title="Shared spending" sub="Your share over the last 6 months" to="/groups" link="Groups" />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={money.monthly} margin={{ left: -18, right: 8, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="spend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="month" tickFormatter={formatMonth} tickLine={false} axisLine={false} fontSize={12} tick={{ fill: '#64748b' }} />
                <YAxis tickFormatter={rupeeTick} tickLine={false} axisLine={false} fontSize={12} tick={{ fill: '#94a3b8' }} width={48} />
                <Tooltip
                  formatter={(v) => [formatINR(v), 'Your share']}
                  labelFormatter={formatMonth}
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', boxShadow: 'none' }}
                />
                <Area type="monotone" dataKey="amount" stroke="#059669" strokeWidth={2.5} fill="url(#spend)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] md:p-6">
          <SectionHead title="By category" sub="Where your share goes" />
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={money.byCategory} dataKey="amount" nameKey="category" innerRadius={48} outerRadius={72} paddingAngle={3} stroke="none">
                  {money.byCategory.map((c, i) => (
                    <Cell key={c.category} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatINR(v)} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-2 flex flex-col gap-2">
            {money.byCategory.slice(0, 5).map((c, i) => (
              <li key={c.category} className="flex items-center gap-2.5 text-sm">
                <span className="size-2 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                <span className="flex-1 truncate text-slate-600">{c.category}</span>
                <span className="font-medium text-slate-900">{formatINR(c.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {loans && (
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] md:p-6">
          <SectionHead title="Lent & borrowed" sub="Personal IOUs, separate from group splits" to="/loans" />
          <div className="mb-5 grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-emerald-50 px-4 py-3">
              <p className="text-xs font-medium text-emerald-700/80">They owe you</p>
              <p className="mt-1 text-lg font-semibold text-emerald-800">{formatINR(loans.lent)}</p>
            </div>
            <div className="rounded-2xl bg-rose-50 px-4 py-3">
              <p className="text-xs font-medium text-rose-700/80">You owe them</p>
              <p className="mt-1 text-lg font-semibold text-rose-800">{formatINR(loans.borrowed)}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 px-4 py-3">
              <p className="text-xs font-medium text-slate-500">Net</p>
              <p className={`mt-1 text-lg font-semibold ${loanNet > 0 ? 'text-emerald-700' : loanNet < 0 ? 'text-rose-700' : 'text-slate-800'}`}>
                {loanNet === 0 ? 'Even' : formatINR(loanNet, { signed: true })}
              </p>
            </div>
          </div>
          {loans.people.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-500">No personal IOUs yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {loans.people.slice(0, 5).map((p) => (
                <li key={p.name} className="flex items-center gap-3 py-2.5">
                  <Avatar user={p} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{p.name}</span>
                  <span className={`text-sm font-medium ${p.net > 0 ? 'text-emerald-600' : p.net < 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                    {p.net === 0 ? 'even' : p.net > 0 ? `owes you ${formatINR(p.net)}` : `you owe ${formatINR(-p.net)}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] md:p-6">
          <SectionHead title="Upcoming bills" sub="Next 30 days" to="/bills" />
          {bills.next30.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Nothing due in the next 30 days.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {bills.next30.slice(0, 6).map((b) => (
                <li key={`${b._id}-${b.date}`} className="flex items-center gap-3 py-2.5">
                  <span
                    className={`w-[5.5rem] shrink-0 rounded-full px-2 py-1 text-center text-[11px] font-semibold ${
                      b.daysLeft < 0
                        ? 'bg-rose-50 text-rose-700'
                        : b.daysLeft <= 3
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {dueLabel(b.daysLeft)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{b.name}</span>
                  <span className="text-sm font-semibold text-slate-900">{formatINR(b.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] md:p-6">
          <SectionHead title="Recent activity" sub="Latest group expenses" to="/groups" link="Groups" />
          {money.recent.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No group activity yet.</p>
          ) : (
            <ul className="-mx-2">
              {money.recent.map((e) => (
                <li key={e._id}>
                  <Link to={`/groups/${e.group._id}`} className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-slate-50">
                    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-slate-100 text-lg">{e.group.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">{e.description}</span>
                      <span className="block text-xs text-slate-500">
                        {e.paidBy._id === user.id ? 'You' : e.paidBy.name.split(' ')[0]} paid {formatINR(e.amount)} · {formatDate(e.date)}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block text-[11px] text-slate-400">your share</span>
                      <span className="text-sm font-semibold text-slate-900">{formatINR(e.myShare)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
