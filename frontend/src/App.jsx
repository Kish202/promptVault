import { useEffect, useState } from 'react';
import { api } from './api';
import Pagination from './components/Pagination.jsx';
import PromptCard from './components/PromptCard.jsx';
import PromptForm from './components/PromptForm.jsx';
import StatsBar from './components/StatsBar.jsx';
import useDebounce from './useDebounce';

const EMPTY_META = { total: 0, page: 1, limit: 5, pages: 1, hasPrev: false, hasNext: false, from: 0, to: 0 };

export default function App() {
  const [meta, setMeta] = useState({ models: [], categories: [] });
  const [filters, setFilters] = useState({ search: '', model: '', category: '', tag: '', sort: 'newest' });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);
  const [data, setData] = useState({ items: [], meta: EMPTY_META });
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const search = useDebounce(filters.search, 350);

  useEffect(() => {
    api.meta().then(setMeta).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    api.stats().then(setStats).catch(() => {});
  }, [refreshKey]);

  useEffect(() => {
    setLoading(true);
    api
      .list({ ...filters, search, page, limit })
      .then((res) => {
        if (res.items.length === 0 && page > 1) {
          setPage(res.meta.pages);
          return;
        }
        setData(res);
        setError('');
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [search, filters.model, filters.category, filters.tag, filters.sort, page, limit, refreshKey]);

  const goToPage = (p) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateFilter = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const replaceItem = (updated) =>
    setData((d) => ({ ...d, items: d.items.map((p) => (p._id === updated._id ? updated : p)) }));

  const handleCreated = () => {
    setShowForm(false);
    setPage(1);
    setRefreshKey((k) => k + 1);
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this prompt?')) return;
    await api.remove(id);
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur md:px-12 md:py-3.5">
        <div className="flex items-center gap-3">
          <div className="grid size-9 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-600 text-lg text-white md:size-11 md:text-xl">
            ⚡
          </div>
          <span className="text-lg font-extrabold tracking-tight md:text-2xl">PromptVault</span>
        </div>
        <button
          className="cursor-pointer rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold whitespace-nowrap text-white transition hover:bg-brand-700 md:px-5 md:py-2.5 md:text-base"
          onClick={() => setShowForm(true)}
        >
          + New Prompt
        </button>
      </header>

      <section className="border-b border-slate-200 bg-[radial-gradient(800px_300px_at_0%_0%,color-mix(in_oklab,var(--color-brand-500)_18%,transparent),transparent_70%),linear-gradient(180deg,var(--color-brand-50)_0%,var(--color-slate-50)_100%)] px-4 py-7 md:px-12 md:py-16">
        <div className="grid items-center gap-7 lg:grid-cols-[1.3fr_1fr] lg:gap-16">
          <div>
            <h1 className="mb-3 text-3xl leading-tight font-extrabold tracking-tight md:text-5xl">
              Discover the best AI prompts
            </h1>
            <p className="mb-5 text-base text-slate-500 md:mb-7 md:text-lg">
              Copy in one click, upvote what works, share your own.
            </p>
            <input
              className="field rounded-xl px-4 py-3.5 text-base shadow-lg shadow-slate-900/5 md:px-5 md:py-4 md:text-lg"
              placeholder="🔍  Search prompts..."
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
            />
          </div>
          <StatsBar stats={stats} onTagClick={(t) => updateFilter('tag', t)} />
        </div>
      </section>

      <main className="px-4 pt-5 pb-10 md:px-12 md:pt-8 md:pb-16">
        <section className="mb-5 grid grid-cols-2 gap-2.5 md:flex md:flex-wrap md:gap-3">
          <select
            className="field md:flex-1"
            value={filters.model}
            onChange={(e) => updateFilter('model', e.target.value)}
          >
            <option value="">All models</option>
            {meta.models.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <select
            className="field md:flex-1"
            value={filters.category}
            onChange={(e) => updateFilter('category', e.target.value)}
          >
            <option value="">All categories</option>
            {meta.categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            className="field col-span-2 md:flex-1"
            value={filters.sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
          >
            <option value="newest">Newest</option>
            <option value="popular">Most upvoted</option>
            <option value="copied">Most copied</option>
          </select>
          {filters.tag && (
            <button
              className="col-span-2 cursor-pointer justify-self-start rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold whitespace-nowrap text-white"
              onClick={() => updateFilter('tag', '')}
            >
              #{filters.tag} ✕
            </button>
          )}
        </section>

        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-600">⚠️ {error}</div>
        )}

        {loading && data.items.length === 0 ? (
          <p className="mt-16 text-center text-lg text-slate-500">Loading...</p>
        ) : data.items.length === 0 ? (
          <p className="mt-16 text-center text-lg text-slate-500">No prompts found. Be the first to add one!</p>
        ) : (
          <div className={`flex flex-col gap-3 transition-opacity ${loading ? 'pointer-events-none opacity-50' : ''}`}>
            {data.items.map((p) => (
              <PromptCard
                key={p._id}
                prompt={p}
                onUpdate={replaceItem}
                onDelete={handleDelete}
                onTagClick={(t) => updateFilter('tag', t)}
              />
            ))}
          </div>
        )}

        <Pagination
          meta={data.meta}
          onPageChange={goToPage}
          onLimitChange={(l) => {
            setLimit(l);
            setPage(1);
          }}
        />
      </main>

      {showForm && <PromptForm meta={meta} onClose={() => setShowForm(false)} onCreated={handleCreated} />}
    </div>
  );
}
