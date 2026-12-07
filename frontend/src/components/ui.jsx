import { useEffect } from 'react';

export function Avatar({ user, size = 'md', ring = false }) {
  const sizes = { sm: 'size-7 text-xs', md: 'size-9 text-sm', lg: 'size-12 text-base' };
  const initials = (user?.name ?? '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <span
      className={`inline-grid shrink-0 place-items-center rounded-full font-bold text-white ${sizes[size]} ${ring ? 'ring-2 ring-white' : ''}`}
      style={{ backgroundColor: user?.avatarColor ?? '#64748b' }}
      title={user?.name}
    >
      {initials}
    </span>
  );
}

export function AvatarStack({ users, max = 4 }) {
  return (
    <div className="flex -space-x-2">
      {users.slice(0, max).map((u) => (
        <Avatar key={u._id ?? u.id} user={u} size="sm" ring />
      ))}
      {users.length > max && (
        <span className="inline-grid size-7 place-items-center rounded-full bg-slate-200 text-xs font-bold text-slate-600 ring-2 ring-white">
          +{users.length - max}
        </span>
      )}
    </div>
  );
}

export function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/50 backdrop-blur-sm md:items-center md:p-6"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl md:rounded-2xl ${wide ? 'md:max-w-2xl' : 'md:max-w-lg'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button className="btn-ghost text-lg" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>
  );
}

const TONES = {
  neutral: 'text-slate-900',
  good: 'text-brand-600',
  bad: 'text-rose-600',
  warn: 'text-amber-600',
};

export function StatCard({ label, value, hint, tone = 'neutral', icon }) {
  return (
    <div className="card flex flex-col gap-1">
      <div className="flex items-center justify-between text-sm font-medium text-slate-500">
        <span>{label}</span>
        {icon && <span className="text-lg">{icon}</span>}
      </div>
      <strong className={`text-2xl font-extrabold tracking-tight md:text-3xl ${TONES[tone]}`}>{value}</strong>
      {hint && <span className="text-xs text-slate-500 md:text-sm">{hint}</span>}
    </div>
  );
}

export function ErrorBanner({ message }) {
  if (!message) return null;
  return <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{message}</div>;
}

export function EmptyState({ icon, title, children }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <span className="text-4xl">{icon}</span>
      <h3 className="text-lg font-bold">{title}</h3>
      <div className="text-slate-500">{children}</div>
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200 ${className}`} />;
}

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

export function Pagination({ page, pages, total, from, to, onPage, noun = 'records' }) {
  if (!total) return null;
  const btn = 'grid h-9 min-w-9 place-items-center rounded-lg border text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-35';
  const idle = 'border-slate-200 bg-white text-slate-700 enabled:hover:border-brand-600 enabled:hover:text-brand-700';
  const active = 'border-brand-600 bg-brand-600 text-white';

  return (
    <nav className="flex flex-col items-center gap-3 border-t border-slate-100 bg-slate-50/80 px-4 py-3 md:flex-row md:justify-between md:px-5">
      <p className="text-sm text-slate-500">
        Showing <span className="font-semibold text-slate-800">{from}–{to}</span> of{' '}
        <span className="font-semibold text-slate-800">{total}</span> {noun}
      </p>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          <button className={`${btn} ${idle}`} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
            ‹
          </button>
          {pageNumbers(page, pages).map((p, i) =>
            p === '…' ? (
              <span key={`gap-${i}`} className="px-1 text-slate-400">
                …
              </span>
            ) : (
              <button key={p} className={`${btn} ${p === page ? active : idle}`} onClick={() => onPage(p)}>
                {p}
              </button>
            ),
          )}
          <button className={`${btn} ${idle}`} disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
            ›
          </button>
        </div>
      )}
    </nav>
  );
}
