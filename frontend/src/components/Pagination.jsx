const PAGE_SIZES = [5, 10, 20];

const pageBtn =
  'h-9 min-w-9 cursor-pointer rounded-lg border px-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 md:h-10 md:min-w-10 md:px-2.5 md:text-base';
const idleBtn = 'border-slate-200 bg-white text-slate-700 enabled:hover:border-brand-600 enabled:hover:text-brand-600';
const currentBtn = 'border-brand-600 bg-brand-600 text-white';

function pageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('…');
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push('…');
  pages.push(total);
  return pages;
}

export default function Pagination({ meta, onPageChange, onLimitChange }) {
  if (!meta || meta.total === 0) return null;
  const { page, pages, total, from, to, limit, hasPrev, hasNext } = meta;

  return (
    <nav className="mt-6 flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 md:flex-row md:flex-wrap md:justify-between md:gap-4 md:px-5">
      <div className="flex flex-col items-center gap-0.5 md:items-start">
        <span className="text-slate-700">
          Page <strong className="text-slate-900">{page}</strong> of <strong className="text-slate-900">{pages}</strong>
        </span>
        <span className="text-sm text-slate-500">
          Showing {from}–{to} of {total} prompts
        </span>
      </div>

      <div className="flex items-center gap-1 md:gap-1.5">
        <button
          className={`${pageBtn} ${idleBtn} hidden md:block`}
          disabled={!hasPrev}
          onClick={() => onPageChange(1)}
          title="First page"
        >
          «
        </button>
        <button className={`${pageBtn} ${idleBtn}`} disabled={!hasPrev} onClick={() => onPageChange(page - 1)} title="Previous">
          ‹
        </button>
        {pageNumbers(page, pages).map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className="px-1 text-slate-500">
              …
            </span>
          ) : (
            <button
              key={p}
              className={`${pageBtn} ${p === page ? currentBtn : idleBtn}`}
              onClick={() => onPageChange(p)}
            >
              {p}
            </button>
          ),
        )}
        <button className={`${pageBtn} ${idleBtn}`} disabled={!hasNext} onClick={() => onPageChange(page + 1)} title="Next">
          ›
        </button>
        <button
          className={`${pageBtn} ${idleBtn} hidden md:block`}
          disabled={!hasNext}
          onClick={() => onPageChange(pages)}
          title="Last page"
        >
          »
        </button>
      </div>

      <label className="flex items-center gap-2.5">
        <span className="text-slate-500">Per page</span>
        <select className="field w-auto py-2" value={limit} onChange={(e) => onLimitChange(Number(e.target.value))}>
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </nav>
  );
}
