'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell } from 'lucide-react';
import ThemeToggle from './ThemeToggle';

export default function Header() {
  const pathname = usePathname();

  const title = pathname === '/dashboard' ? 'Overview'
    : pathname.includes('/broker') ? 'Broker'
    : pathname.includes('/masters') ? 'Masters'
    : pathname.includes('/copy') ? 'Copy Trading'
    : pathname.includes('/analytics') ? 'Analytics'
    : pathname.includes('/settings') ? 'Settings'
    : pathname.includes('/notifications') ? 'Notifications'
    : 'FlowSync';

  return (
    <header style={{
      height: 60,
      borderBottom: '1px solid var(--border)',
      background: 'var(--bg-card)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 1.5rem',
      position: 'sticky',
      top: 0,
      zIndex: 40,
    }}>
      <h1 style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--text-primary)' }}>{title}</h1>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <Link href="/dashboard/notifications" style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 36,
          height: 36,
          borderRadius: 8,
          border: '1px solid var(--border)',
          background: 'var(--bg-secondary)',
          color: 'var(--text-secondary)',
          cursor: 'pointer',
        }}>
          <Bell size={16} />
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}
