import { useState } from 'react';
import { api } from '../api';

const EMPTY = { title: '', description: '', content: '', model: '', category: '', tags: '', author: '' };

export default function PromptForm({ meta, onClose, onCreated }) {
  const [form, setForm] = useState({
    ...EMPTY,
    model: meta.models[0] || '',
    category: meta.categories[0] || '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.create({
        ...form,
        author: form.author || undefined,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      });
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const label = 'flex flex-1 flex-col gap-1.5 text-sm font-semibold text-slate-700';

  return (
    <div
      className="fixed inset-0 z-20 flex items-end justify-center bg-slate-900/45 md:items-center md:p-5"
      onClick={onClose}
    >
      <form
        className="flex max-h-[92vh] w-full max-w-xl flex-col gap-3.5 overflow-y-auto rounded-t-2xl bg-white px-4 py-5 shadow-2xl md:max-h-[90vh] md:rounded-2xl md:p-7"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <h2 className="mb-1 text-xl font-extrabold md:text-2xl">Share a prompt</h2>
        <label className={label}>
          Title*
          <input className="field" value={form.title} onChange={set('title')} required maxLength={120} />
        </label>
        <label className={label}>
          Short description
          <input className="field" value={form.description} onChange={set('description')} maxLength={300} />
        </label>
        <label className={label}>
          Prompt*
          <textarea
            className="field"
            rows={6}
            value={form.content}
            onChange={set('content')}
            required
            placeholder="Use {placeholders} for parts the user should fill in"
          />
        </label>
        <div className="flex flex-col gap-3.5 md:flex-row">
          <label className={label}>
            Model
            <select className="field" value={form.model} onChange={set('model')}>
              {meta.models.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label className={label}>
            Category
            <select className="field" value={form.category} onChange={set('category')}>
              {meta.categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <label className={label}>
          Tags (comma separated)
          <input className="field" value={form.tags} onChange={set('tags')} placeholder="react, debugging" />
        </label>
        <label className={label}>
          Your name
          <input className="field" value={form.author} onChange={set('author')} placeholder="Anonymous" maxLength={50} />
        </label>
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-600">{error}</div>}
        <div className="flex gap-3 md:justify-end">
          <button
            type="button"
            className="flex-1 cursor-pointer rounded-lg border border-slate-300 bg-white px-5 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-50 md:flex-none"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 cursor-pointer rounded-lg bg-brand-600 px-5 py-2.5 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50 md:flex-none"
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Publish'}
          </button>
        </div>
      </form>
    </div>
  );
}
