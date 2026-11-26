export default function StatsBar({ stats, onTagClick }) {
  if (!stats) return null;
  return (
    <aside className="flex flex-col gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg shadow-slate-900/5 md:gap-5 md:p-6">
      <div className="grid grid-cols-4 gap-x-2 gap-y-3 md:gap-4">
        <div className="flex flex-col">
          <strong className="text-xl leading-tight font-extrabold text-brand-600 md:text-2xl">{stats.total}</strong>
          <span className="text-xs text-slate-500 md:text-sm">prompts</span>
        </div>
        {stats.byModel.map((m) => (
          <div className="flex flex-col" key={m._id}>
            <strong className="text-xl leading-tight font-extrabold md:text-2xl">{m.count}</strong>
            <span className="text-xs text-slate-500 md:text-sm">{m._id}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-4">
        <span className="mr-1 text-sm font-semibold text-slate-500">Trending</span>
        {stats.topTags.slice(0, 5).map((t) => (
          <button key={t._id} className="chip" onClick={() => onTagClick(t._id)}>
            #{t._id}
          </button>
        ))}
      </div>
    </aside>
  );
}
