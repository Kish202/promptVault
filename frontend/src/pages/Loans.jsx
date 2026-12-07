import { useCallback, useEffect, useMemo, useState } from 'react';
import { Avatar, EmptyState, ErrorBanner, Modal, Pagination, Skeleton } from '../components/ui.jsx';
import { useLiveEvent } from '../context/AuthContext.jsx';
import { api } from '../lib/api';
import { dueLabel, formatDate, formatINR, todayISO } from '../lib/format';

const PAGE_SIZE = 5;
const FILTERS = [
  { id: 'open', label: 'Open' },
  { id: 'lent', label: 'They owe me' },
  { id: 'borrowed', label: 'I owe them' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'settled', label: 'Settled' },
];

const statusMeta = (loan) => {
  if (loan.status === 'settled') return { label: 'Settled', className: 'bg-slate-100 text-slate-600' };
  if (loan.daysLeft != null && loan.daysLeft < 0) return { label: dueLabel(loan.daysLeft), className: 'bg-rose-50 text-rose-700' };
  if (loan.daysLeft != null && loan.daysLeft <= 2) return { label: dueLabel(loan.daysLeft), className: 'bg-amber-50 text-amber-800' };
  if (loan.daysLeft != null) return { label: dueLabel(loan.daysLeft), className: 'bg-slate-100 text-slate-600' };
  return { label: 'Open', className: 'bg-brand-50 text-brand-700' };
};

function LoanModal({ onClose, onSaved }) {
  const [form, setForm] = useState({
    side: 'lent',
    personName: '',
    personEmail: '',
    amount: '',
    note: '',
    date: todayISO(),
    dueDate: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.createLoan({
        side: form.side,
        personName: form.personName,
        ...(form.personEmail.trim() && { personEmail: form.personEmail.trim() }),
        amount: parseFloat(form.amount),
        note: form.note,
        date: new Date(form.date).toISOString(),
        ...(form.dueDate && { dueDate: new Date(form.dueDate).toISOString() }),
      });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="Record money between you two" onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          {[
            { id: 'lent', label: 'I lent this' },
            { id: 'borrowed', label: 'I borrowed this' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setForm((f) => ({ ...f, side: opt.id }))}
              className={`cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold transition ${
                form.side === opt.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <label className="label">
          Who
          <input className="field" value={form.personName} onChange={set('personName')} placeholder="Rohan, Dad, a coworker…" required maxLength={60} autoFocus />
        </label>
        <label className="label">
          Their FairShare email <span className="font-normal text-slate-400">(optional)</span>
          <input className="field" type="email" value={form.personEmail} onChange={set('personEmail')} placeholder="so they see it too" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="label">
            Amount (₹)
            <input className="field text-lg font-bold" type="number" min="0.01" step="0.01" inputMode="decimal" value={form.amount} onChange={set('amount')} required />
          </label>
          <label className="label">
            When
            <input className="field" type="date" value={form.date} max={todayISO()} onChange={set('date')} />
          </label>
        </div>
        <label className="label">
          What was it for
          <input className="field" value={form.note} onChange={set('note')} placeholder="Emergency cash, concert tickets…" maxLength={120} />
        </label>
        <label className="label">
          Payback by <span className="font-normal text-slate-400">(optional)</span>
          <input className="field" type="date" value={form.dueDate} onChange={set('dueDate')} />
        </label>
        <ErrorBanner message={error} />
        <button className="btn-primary py-3" disabled={busy}>
          {busy ? 'Saving…' : form.side === 'lent' ? 'They owe me this' : 'I owe them this'}
        </button>
      </form>
    </Modal>
  );
}

function RepayModal({ loan, onClose, onSaved }) {
  const [amount, setAmount] = useState(String(loan.remaining / 100));
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.repayLoan(loan._id, { amount: parseFloat(amount), note });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={loan.iLent ? `${loan.other.name} is paying you back` : `Pay ${loan.other.name} back`} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <p className="text-sm text-slate-500">
          {formatINR(loan.remaining)} still outstanding
          {loan.amount !== loan.remaining && <span> of {formatINR(loan.amount)}</span>}
        </p>
        <label className="label">
          Amount (₹)
          <input className="field text-center text-2xl font-bold" type="number" min="0.01" step="0.01" max={loan.remaining / 100} value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </label>
        <label className="label">
          Note
          <input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="UPI, cash, bank…" />
        </label>
        <ErrorBanner message={error} />
        <div className="flex gap-3">
          <button type="button" className="btn-secondary flex-1" onClick={() => setAmount(String(loan.remaining / 100))}>
            Full amount
          </button>
          <button className="btn-primary flex-1" disabled={busy}>
            {busy ? 'Saving…' : 'Record payback'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function LoanRow({ loan, onRepay, onDelete }) {
  const [open, setOpen] = useState(false);
  const paid = loan.amount - loan.remaining;
  const pct = loan.amount ? Math.round((paid / loan.amount) * 100) : 0;
  const status = statusMeta(loan);

  return (
    <li className="border-b border-slate-100 last:border-0">
      <button
        className="grid w-full cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-3.5 text-left hover:bg-slate-50 md:grid-cols-[auto_minmax(0,1fr)_8rem_7.5rem_1.25rem] md:px-5"
        onClick={() => setOpen((o) => !o)}
      >
        <Avatar user={loan.other} />
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-900">{loan.other.name}</p>
          <p className="truncate text-sm text-slate-500">
            {loan.iLent ? 'Owes you' : 'You owe'}
            {loan.note ? ` · ${loan.note}` : ''}
            {!loan.other._id && <span className="text-slate-400"> · off-app</span>}
          </p>
        </div>
        <span className={`hidden rounded-full px-2.5 py-1 text-center text-xs font-semibold md:inline ${status.className}`}>{status.label}</span>
        <div className="text-right">
          <p className={`font-bold tabular-nums ${loan.iLent ? 'text-brand-700' : 'text-rose-600'}`}>{formatINR(loan.remaining)}</p>
          <p className={`text-xs font-medium md:hidden ${loan.status === 'settled' ? 'text-slate-400' : loan.daysLeft < 0 ? 'text-rose-600' : 'text-slate-400'}`}>
            {status.label}
          </p>
        </div>
        <span className={`hidden text-slate-300 transition md:block ${open ? 'rotate-90' : ''}`}>›</span>
      </button>
      {open && (
        <div className="mx-4 mb-4 rounded-xl border border-slate-100 bg-slate-50 p-4 md:mx-5">
          <div className="mb-2 flex justify-between text-sm">
            <span className="text-slate-500">Paid back</span>
            <span className="font-semibold tabular-nums">
              {formatINR(paid)} of {formatINR(loan.amount)} · {pct}%
            </span>
          </div>
          <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div className={`h-full rounded-full ${loan.status === 'settled' ? 'bg-brand-600' : 'bg-brand-400'}`} style={{ width: `${pct}%` }} />
          </div>
          <p className="mb-3 text-xs text-slate-500">
            Recorded {formatDate(loan.date)}
            {loan.dueDate ? ` · due ${formatDate(loan.dueDate)}` : ''}
          </p>
          {loan.repayments?.length > 0 && (
            <ul className="mb-3 flex flex-col gap-1 text-sm">
              {loan.repayments.map((r, i) => (
                <li key={`${r.date}-${i}`} className="flex justify-between text-slate-600">
                  <span>
                    {formatDate(r.date)}
                    {r.note ? ` · ${r.note}` : ''}
                  </span>
                  <span className="font-semibold tabular-nums">{formatINR(r.amount)}</span>
                </li>
              ))}
            </ul>
          )}
          {loan.status === 'open' && (
            <div className="flex gap-2">
              <button className="btn-primary flex-1 py-2" onClick={() => onRepay(loan)}>
                Record a payback
              </button>
              <button
                className="btn-ghost text-rose-600"
                onClick={async () => {
                  if (!confirm('Delete this record?')) return;
                  await onDelete(loan);
                }}
              >
                Delete
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function pageSlice(items, page) {
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE_SIZE;
  const slice = items.slice(start, start + PAGE_SIZE);
  return {
    page: current,
    pages,
    total: items.length,
    from: items.length ? start + 1 : 0,
    to: start + slice.length,
    slice,
  };
}

export default function Loans() {
  const [loans, setLoans] = useState(null);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('open');
  const [person, setPerson] = useState(null);
  const [page, setPage] = useState(1);
  const [peoplePage, setPeoplePage] = useState(1);
  const [modal, setModal] = useState(null);

  const load = useCallback(async () => {
    try {
      const [list, sum] = await Promise.all([api.loans(), api.loanSummary()]);
      setLoans(list);
      setSummary(sum);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useLiveEvent('loan:changed', load);
  useLiveEvent('notification', (n) => n.link === '/loans' && load());

  const shown = useMemo(() => {
    if (!loans) return [];
    return loans.filter((l) => {
      if (person && l.other.name !== person) return false;
      if (filter === 'open') return l.status === 'open';
      if (filter === 'lent') return l.status === 'open' && l.iLent;
      if (filter === 'borrowed') return l.status === 'open' && !l.iLent;
      if (filter === 'overdue') return l.status === 'open' && l.daysLeft != null && l.daysLeft < 0;
      if (filter === 'settled') return l.status === 'settled';
      return true;
    });
  }, [loans, filter, person]);

  const records = pageSlice(shown, page);
  const people = pageSlice(summary?.people ?? [], peoplePage);

  const setFilterAndReset = (id) => {
    setFilter(id);
    setPage(1);
  };

  if (error) return <ErrorBanner message={error} />;
  if (!loans || !summary) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-28" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 pb-4">
      <div className="sticky top-0 z-10 -mx-4 -mt-5 border-b border-slate-200/80 bg-slate-50 px-4 pt-5 pb-3 shadow-[0_-40px_0_0_#f8fafc] md:-mx-8 md:-mt-8 md:px-8 md:pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight md:text-2xl">Lent & borrowed</h1>
            <p className="text-sm text-slate-500">Personal IOUs — not group splits.</p>
          </div>
          <button className="btn-primary" onClick={() => setModal({ type: 'new' })}>
            Record an IOU
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilterAndReset(f.id)}
              className={`cursor-pointer rounded-full px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition ${
                filter === f.id ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col divide-y divide-slate-100 md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="flex items-baseline justify-between gap-3 px-4 py-3 md:block md:p-6">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase">They owe you</p>
            <p className="text-xl font-extrabold tracking-tight text-brand-700 tabular-nums md:mt-2 md:text-3xl">{formatINR(summary.lent)}</p>
            <p className="mt-1 hidden text-sm text-slate-500 md:block">
              {summary.openCount} open record{summary.openCount === 1 ? '' : 's'}
            </p>
          </div>
          <div className="flex items-baseline justify-between gap-3 px-4 py-3 md:block md:p-6">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase">You owe them</p>
            <p className="text-xl font-extrabold tracking-tight text-rose-600 tabular-nums md:mt-2 md:text-3xl">{formatINR(summary.borrowed)}</p>
            <p className="mt-1 hidden text-sm text-slate-500 md:block">Personal, not groups</p>
          </div>
          <div className="flex items-baseline justify-between gap-3 px-4 py-3 md:block md:p-6">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase">Net</p>
            <p
              className={`text-xl font-extrabold tracking-tight tabular-nums md:mt-2 md:text-3xl ${
                summary.net > 0 ? 'text-brand-700' : summary.net < 0 ? 'text-rose-600' : 'text-slate-900'
              }`}
            >
              {summary.net === 0 ? 'Even' : formatINR(Math.abs(summary.net))}
            </p>
            <p className="mt-1 hidden text-sm text-slate-500 md:block">
              {summary.net > 0 ? 'You are owed overall' : summary.net < 0 ? 'You owe overall' : 'Nothing outstanding'}
            </p>
          </div>
        </div>
      </section>

      {summary.overdueCount > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-rose-100 text-sm font-bold text-rose-700">!</span>
          <p className="text-sm text-rose-800">
            <strong>{summary.overdueCount}</strong> IOU{summary.overdueCount === 1 ? ' is' : 's are'} past due, totalling{' '}
            <strong>{formatINR(summary.overdueAmount)}</strong>.
          </p>
        </div>
      )}

      {summary.people.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between px-5 py-4">
            <h2 className="text-sm font-bold tracking-tight">By person</h2>
            {person && (
              <button className="text-sm font-semibold text-brand-700 hover:underline" onClick={() => { setPerson(null); setPage(1); }}>
                Clear filter
              </button>
            )}
          </div>
          <ul>
            {people.slice.map((p) => {
              const active = person === p.name;
              return (
                <li key={p.name} className="border-t border-slate-100">
                  <button
                    className={`flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-left hover:bg-slate-50 ${active ? 'bg-brand-50' : ''}`}
                    onClick={() => {
                      setPerson(active ? null : p.name);
                      setPage(1);
                    }}
                  >
                    <Avatar user={p} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {p.name}
                        {!p.onApp && <span className="ml-2 text-xs font-medium text-slate-400">off-app</span>}
                      </p>
                      <p className="text-sm text-slate-500">
                        {p.count} open
                        {p.lent ? ` · they owe ${formatINR(p.lent)}` : ''}
                        {p.borrowed ? ` · you owe ${formatINR(p.borrowed)}` : ''}
                      </p>
                    </div>
                    <span className={`font-bold tabular-nums ${p.net > 0 ? 'text-brand-700' : p.net < 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                      {p.net === 0 ? 'even' : formatINR(p.net, { signed: true })}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Pagination
            {...people}
            onPage={setPeoplePage}
            noun="people"
          />
        </section>
      )}

      {loans.length === 0 ? (
        <EmptyState icon="🤝" title="No IOUs yet">
          Record money you lent a friend, or money you borrowed, even if they are not on FairShare.
        </EmptyState>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 px-5 py-4">
            <h2 className="text-sm font-bold tracking-tight">Records</h2>
            {person && <p className="truncate text-sm text-slate-500">Filtered to {person}</p>}
          </div>
          {records.total === 0 ? (
            <p className="px-5 pb-8 text-center text-slate-500">Nothing in this list.</p>
          ) : (
            <>
              <div className="hidden border-t border-slate-100 px-5 py-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase md:grid md:grid-cols-[auto_minmax(0,1fr)_8rem_7.5rem_1.25rem] md:items-center md:gap-3">
                <span className="size-9" />
                <span>Person</span>
                <span>Status</span>
                <span className="text-right">Outstanding</span>
                <span />
              </div>
              <ul className="border-t border-slate-100">
                {records.slice.map((loan) => (
                  <LoanRow
                    key={loan._id}
                    loan={loan}
                    onRepay={(l) => setModal({ type: 'repay', loan: l })}
                    onDelete={async (l) => {
                      await api.deleteLoan(l._id);
                      load();
                    }}
                  />
                ))}
              </ul>
              <Pagination {...records} onPage={setPage} noun="records" />
            </>
          )}
        </section>
      )}

      {modal?.type === 'new' && (
        <LoanModal
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            load();
          }}
        />
      )}
      {modal?.type === 'repay' && (
        <RepayModal
          loan={modal.loan}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            load();
          }}
        />
      )}
    </div>
  );
}
