import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveEvent } from '../context/AuthContext.jsx';
import { api } from '../lib/api';
import { timeAgo } from '../lib/format';

const ICONS = {
  bill_due: '⏰',
  bill_overdue: '🚨',
  expense_added: '🧾',
  settlement: '✅',
  group_added: '👥',
};

export default function NotificationBell() {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const panelRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .notifications()
      .then((res) => {
        setItems(res.items);
        setUnread(res.unread);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => panelRef.current && !panelRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  useLiveEvent('notification', (n) => {
    setItems((list) => [n, ...list].slice(0, 30));
    setUnread((c) => c + 1);
    setToasts((t) => [...t, n]);
    setTimeout(() => setToasts((t) => t.filter((x) => x._id !== n._id)), 5000);
  });

  const openItem = async (n) => {
    setOpen(false);
    setToasts((t) => t.filter((x) => x._id !== n._id));
    if (!n.read) {
      setItems((list) => list.map((x) => (x._id === n._id ? { ...x, read: true } : x)));
      setUnread((c) => Math.max(0, c - 1));
      api.readNotification(n._id).catch(() => {});
    }
    if (n.link) navigate(n.link);
  };

  const markAll = async () => {
    setItems((list) => list.map((x) => ({ ...x, read: true })));
    setUnread(0);
    await api.readAllNotifications().catch(() => {});
  };

  return (
    <>
      <div className="relative" ref={panelRef}>
        <button
          className="relative grid size-10 cursor-pointer place-items-center rounded-full text-xl transition hover:bg-slate-100"
          onClick={() => setOpen((o) => !o)}
          aria-label="Notifications"
        >
          🔔
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-accent-400 px-1 text-[11px] font-bold text-slate-900 ring-2 ring-white">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>

        {open && (
          <div className="fixed inset-x-3 top-16 z-30 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl md:absolute md:inset-x-auto md:top-12 md:right-0 md:w-96">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <strong>Notifications</strong>
              {unread > 0 && (
                <button className="cursor-pointer text-sm font-semibold text-brand-600 hover:underline" onClick={markAll}>
                  Mark all read
                </button>
              )}
            </div>
            <ul className="max-h-[60vh] overflow-y-auto">
              {items.length === 0 && <li className="px-4 py-10 text-center text-slate-500">You're all caught up 🎉</li>}
              {items.map((n) => (
                <li key={n._id}>
                  <button
                    className={`flex w-full cursor-pointer gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${n.read ? '' : 'bg-brand-50/60'}`}
                    onClick={() => openItem(n)}
                  >
                    <span className="text-xl">{ICONS[n.type] ?? '🔔'}</span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                      {n.body && <span className="text-sm text-slate-500">{n.body}</span>}
                      <span className="mt-0.5 text-xs text-slate-400">{timeAgo(n.createdAt)}</span>
                    </span>
                    {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="fixed right-3 bottom-20 left-3 z-50 flex flex-col gap-2 md:right-6 md:bottom-6 md:left-auto md:w-96">
        {toasts.map((n) => (
          <button
            key={n._id}
            onClick={() => openItem(n)}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xl"
          >
            <span className="text-xl">{ICONS[n.type] ?? '🔔'}</span>
            <span className="flex flex-col">
              <span className="text-sm font-semibold">{n.title}</span>
              {n.body && <span className="text-sm text-slate-500">{n.body}</span>}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
