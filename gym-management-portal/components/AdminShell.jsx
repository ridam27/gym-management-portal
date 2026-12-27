'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  UserCheck,
  ClockAlert,
  UserX,
  CreditCard,
  Settings,
  LogOut,
  Menu,
  X,
  Dumbbell,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/members/active', label: 'Active Members', icon: UserCheck },
  { href: '/members/expired', label: 'Expired Members', icon: ClockAlert },
  { href: '/members/inactive', label: 'Inactive Members', icon: UserX },
  { href: '/plans', label: 'Membership Plans', icon: CreditCard },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export default function AdminShell({ admin, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/login');
      router.refresh();
    }
  }

  function isActiveRoute(href) {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-charcoal">
      <div className="overflow-y-auto">
        <div className="flex h-16 items-center gap-3 border-b border-borderdark px-5">
          <div className="flex h-9 w-9 items-center justify-center bg-accent text-white">
            <Dumbbell className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-white">Ironforge</p>
            <p className="text-[11px] uppercase tracking-widest text-zinc-400">Management Portal</p>
          </div>
        </div>

        <nav className="space-y-1 p-3" aria-label="Portal Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActiveRoute(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'border-l-2 border-accent bg-graphite text-white'
                    : 'border-l-2 border-transparent text-zinc-400 hover:bg-graphite/60 hover:text-zinc-100'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-accent' : 'text-zinc-500'}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-borderdark p-4">
        <div className="mb-3">
          <p className="truncate text-sm font-semibold text-white">{admin.name}</p>
          <p className="truncate text-xs text-zinc-400">{admin.email}</p>
          <span className="mt-1.5 inline-block border border-borderdark bg-obsidian px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
            {admin.role === 'super_admin' ? 'Super Admin' : 'Admin'}
          </span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center justify-center gap-2 border border-borderdark bg-obsidian px-3 py-2 text-xs font-semibold uppercase tracking-wider text-zinc-200 transition hover:border-rose-500/60 hover:text-white disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5" />
          {loggingOut ? 'Signing Out...' : 'Sign Out'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-obsidian">
      <aside className="hidden w-64 shrink-0 border-r border-borderdark lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 border-r border-borderdark">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 p-1.5 text-zinc-400 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-borderdark bg-charcoal px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="border border-borderdark p-2 text-zinc-300 hover:text-white lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
              Membership Management System
            </span>
          </div>
          <div className="text-xs text-zinc-400">
            Timezone: <span className="font-semibold text-zinc-200">Asia/Kolkata</span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
