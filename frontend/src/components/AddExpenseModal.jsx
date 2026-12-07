import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api';
import { formatINR, todayISO } from '../lib/format';
import { Avatar, ErrorBanner, Modal } from './ui.jsx';

export const CATEGORY_ICONS = {
  Food: '🍽️',
  Travel: '✈️',
  Stay: '🏨',
  Groceries: '🛒',
  Rent: '🏠',
  Utilities: '💡',
  Shopping: '🛍️',
  Entertainment: '🎉',
  Other: '🧾',
};

const SPLITS = [
  { id: 'equal', label: 'Equally' },
  { id: 'exact', label: 'Exact ₹' },
  { id: 'percent', label: 'Percent %' },
];

export default function AddExpenseModal({ group, onClose, onSaved }) {
  const { user } = useAuth();
  const members = group.members;
  const [form, setForm] = useState({
    description: '',
    amount: '',
    paidBy: user.id,
    category: 'Food',
    date: todayISO(),
  });
  const [splitType, setSplitType] = useState('equal');
  const [included, setIncluded] = useState(() => new Set(members.map((m) => m._id)));
  const [values, setValues] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const total = Math.round((parseFloat(form.amount) || 0) * 100);
  const participants = members.filter((m) => included.has(m._id));

  const summary = useMemo(() => {
    if (splitType === 'equal') {
      const each = participants.length ? total / participants.length : 0;
      return { ok: participants.length > 0 && total > 0, note: participants.length ? `${formatINR(Math.floor(each))} each` : 'Pick at least one person' };
    }
    const entered = participants.reduce((sum, m) => sum + (parseFloat(values[m._id]) || 0), 0);
    if (splitType === 'exact') {
      const left = total - Math.round(entered * 100);
      return { ok: total > 0 && left === 0, note: left === 0 ? 'Adds up ✓' : `${formatINR(Math.abs(left))} ${left > 0 ? 'left to assign' : 'too much'}` };
    }
    const left = Math.round((100 - entered) * 100) / 100;
    return { ok: total > 0 && left === 0, note: left === 0 ? 'Adds up to 100% ✓' : `${Math.abs(left)}% ${left > 0 ? 'left' : 'too much'}` };
  }, [splitType, participants, values, total]);

  const previewFor = (id) => {
    if (!included.has(id) || !total) return null;
    if (splitType === 'equal') return total / participants.length;
    const v = parseFloat(values[id]) || 0;
    return splitType === 'exact' ? v * 100 : (total * v) / 100;
  };

  const toggle = (id) =>
    setIncluded((set) => {
      const next = new Set(set);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.addExpense(group._id, {
        ...form,
        amount: parseFloat(form.amount),
        date: new Date(form.date).toISOString(),
        splitType,
        shares: participants.map((m) => ({
          user: m._id,
          ...(splitType !== 'equal' && { value: parseFloat(values[m._id]) || 0 }),
        })),
      });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <Modal title="Add an expense" onClose={onClose} wide>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <div className="grid gap-4 md:grid-cols-[1fr_180px]">
          <label className="label">
            What was it for?
            <input className="field" value={form.description} onChange={set('description')} placeholder="Dinner, cab, tickets…" required maxLength={100} />
          </label>
          <label className="label">
            Amount (₹)
            <input className="field text-lg font-bold" type="number" min="0.01" step="0.01" inputMode="decimal" value={form.amount} onChange={set('amount')} placeholder="0" required />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <label className="label">
            Paid by
            <select className="field" value={form.paidBy} onChange={set('paidBy')}>
              {members.map((m) => (
                <option key={m._id} value={m._id}>
                  {m._id === user.id ? 'You' : m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="label">
            Category
            <select className="field" value={form.category} onChange={set('category')}>
              {Object.entries(CATEGORY_ICONS).map(([c, icon]) => (
                <option key={c} value={c}>
                  {icon} {c}
                </option>
              ))}
            </select>
          </label>
          <label className="label col-span-2 md:col-span-1">
            Date
            <input className="field" type="date" value={form.date} max={todayISO()} onChange={set('date')} />
          </label>
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-700">Split</span>
            <div className="flex rounded-lg bg-slate-100 p-1">
              {SPLITS.map((s) => (
                <button
                  type="button"
                  key={s.id}
                  onClick={() => setSplitType(s.id)}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-semibold transition ${
                    splitType === s.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <ul className="flex flex-col gap-2">
            {members.map((m) => {
              const on = included.has(m._id);
              const preview = previewFor(m._id);
              return (
                <li key={m._id} className="flex items-center gap-3">
                  <input type="checkbox" className="size-4 accent-brand-600" checked={on} onChange={() => toggle(m._id)} />
                  <Avatar user={m} size="sm" />
                  <span className={`min-w-0 flex-1 truncate text-sm font-medium ${on ? '' : 'text-slate-400'}`}>
                    {m._id === user.id ? 'You' : m.name}
                  </span>
                  {splitType !== 'equal' && on && (
                    <input
                      className="field w-24 py-1.5 text-right"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={values[m._id] ?? ''}
                      onChange={(e) => setValues((v) => ({ ...v, [m._id]: e.target.value }))}
                      placeholder={splitType === 'exact' ? '₹0' : '0%'}
                    />
                  )}
                  <span className="w-20 text-right text-sm font-semibold text-slate-600">{preview != null ? formatINR(Math.round(preview)) : '–'}</span>
                </li>
              );
            })}
          </ul>

          <p className={`text-right text-sm font-semibold ${summary.ok ? 'text-brand-600' : 'text-amber-600'}`}>{summary.note}</p>
        </div>

        <ErrorBanner message={error} />
        <div className="flex gap-3 md:justify-end">
          <button type="button" className="btn-secondary flex-1 md:flex-none" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary flex-1 md:flex-none" disabled={busy || !summary.ok}>
            {busy ? 'Saving…' : `Add ${total ? formatINR(total) : 'expense'}`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
