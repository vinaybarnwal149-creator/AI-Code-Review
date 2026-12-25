import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { FilePlus2, History, LayoutDashboard, LogOut, Menu, User, X } from 'lucide-react';
import { APP_NAME } from '@ai-review/shared';
import { useAuth } from '../lib/auth';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/reviews/new', label: 'New review', icon: FilePlus2 },
  { to: '/reviews', label: 'History', icon: History },
  { to: '/profile', label: 'Profile', icon: User },
];

export function PrivateLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#16213A] lg:flex">
      {/* Mobile top bar */}
      <header className="flex items-center justify-between border-b border-[#D9DEE8] bg-white px-4 py-3 lg:hidden">
        <Link to="/dashboard" className="text-base font-semibold tracking-tight text-[#16213A]">
          {APP_NAME}
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] border border-[#D9DEE8] bg-white"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile menu */}
      {mobileOpen && (
        <nav aria-label="Mobile navigation" className="border-b border-[#D9DEE8] bg-white p-3 lg:hidden">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/reviews'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center gap-3 rounded-[6px] px-3 text-sm font-medium ${
                        isActive
                          ? 'bg-[#EEF2FF] text-[#3446C8]'
                          : 'text-[#16213A] hover:bg-[#F7F9FC]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-[6px] px-3 text-sm font-medium text-[#5A6478] hover:bg-[#F7F9FC] hover:text-[#16213A]"
              >
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            </li>
          </ul>
        </nav>
      )}

      {/* Desktop left sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-[#D9DEE8] bg-white p-4 lg:flex">
        <div>
          <Link
            to="/dashboard"
            className="block px-2 py-2 text-base font-semibold tracking-tight text-[#16213A]"
          >
            {APP_NAME}
          </Link>
          <nav aria-label="Main navigation" className="mt-6 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/reviews'}
                  className={({ isActive }) =>
                    `flex min-h-[44px] items-center gap-3 rounded-[6px] px-3 text-sm font-medium ${
                      isActive
                        ? 'bg-[#EEF2FF] text-[#3446C8]'
                        : 'text-[#16213A] hover:bg-[#F7F9FC]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#D9DEE8] pt-4">
          {user && (
            <div className="mb-2 truncate px-2 text-xs text-[#5A6478]" title={user.email}>
              {user.name || user.email}
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-[6px] px-3 text-sm font-medium text-[#5A6478] hover:bg-[#F7F9FC] hover:text-[#16213A]"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
