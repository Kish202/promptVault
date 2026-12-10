import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import NotificationBell from './NotificationBell.jsx';
import { Avatar } from './ui.jsx';

const NAV = [
  { to: '/', label: 'Dashboard', icon: '📊', end: true },
  { to: '/groups', label: 'Split expenses', short: 'Groups', icon: '👥' },
  { to: '/loans', label: 'Lent & borrowed', short: 'IOUs', icon: '🤝' },
  { to: '/bills', label: 'Bills & subscriptions', short: 'Bills', icon: '🗓️' },
];

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="relative grid size-9 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-teal-600 text-lg text-white shadow-md shadow-brand-600/30">
        💸
        <span className="accent-pip absolute -top-0.5 -right-0.5 ring-2 ring-white" />
      </span>
      <span className="text-xl font-extrabold tracking-tight">FairShare</span>
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex h-dvh overflow-hidden bg-slate-50 font-sans text-slate-900">
      <aside className="hidden h-full w-64 shrink-0 flex-col border-r border-slate-200 bg-white px-4 py-6 md:flex">
        <div className="px-2">
          <Logo />
        </div>
        <nav className="mt-8 flex flex-col gap-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold transition ${
                  isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-accent-400" />}
                  <span className="text-lg">{item.icon}</span>
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-3 rounded-xl border border-slate-200 p-3">
          <Avatar user={user} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <button className="btn-ghost" onClick={logout} title="Log out">
            ↪
          </button>
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="z-20 flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur md:justify-end md:px-8 md:py-3">
          <div className="md:hidden">
            <Logo />
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <button className="cursor-pointer md:hidden" onClick={logout} title="Log out">
              <Avatar user={user} size="sm" />
            </button>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 pt-5 pb-6 md:px-8 md:pt-8 md:pb-10">
          <Outlet />
        </main>

        <nav className="grid shrink-0 grid-cols-4 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex flex-col items-center gap-0.5 py-2.5 text-xs font-semibold ${isActive ? 'text-brand-600' : 'text-slate-500'}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute top-1 h-1 w-1 rounded-full bg-accent-400" />}
                  <span className="text-xl">{item.icon}</span>
                  {item.short ?? item.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
