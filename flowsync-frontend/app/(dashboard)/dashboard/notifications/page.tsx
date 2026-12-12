'use client';

import { useEffect, useState } from 'react';
import { Bell, CheckCheck, Loader2, Trash2, X } from 'lucide-react';
import { notificationsAPI } from '@/lib/api/client';
import api from '@/lib/api/client';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

const typeColor: Record<string, string> = {
  trade: 'badge-blue',
  info: 'badge-blue',
  warning: 'badge-warning',
  error: 'badge-danger',
  success: 'badge-success',
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const res = await notificationsAPI.list();
      setNotifications(res.data?.data || []);
    } finally {
      setLoading(false);
    }
  };

  const markRead = async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
    setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true } : n));
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const deleteNotif = async (id: string) => {
    await api.delete(`/notifications/${id}`);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div style={{ maxWidth: 700 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
            Notifications
            {unreadCount > 0 && (
              <span className="badge badge-blue">{unreadCount} new</span>
            )}
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 2 }}>Your activity and alerts</p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="btn btn-secondary" style={{ gap: 6, fontSize: '0.8rem' }}>
            <CheckCheck size={14} /> Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
          <Loader2 size={24} className="spin" />
        </div>
      ) : notifications.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
          <Bell size={40} style={{ margin: '0 auto 1rem', opacity: 0.3, color: 'var(--text-muted)' }} />
          <p style={{ color: 'var(--text-secondary)' }}>No notifications yet</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {notifications.map((n) => (
            <div key={n.id} className="card" style={{
              display: 'flex', alignItems: 'flex-start', gap: '0.875rem', padding: '1rem 1.25rem',
              opacity: n.is_read ? 0.65 : 1,
              borderLeft: n.is_read ? undefined : '3px solid var(--accent)',
              transition: 'opacity 0.2s',
            }}>
              <div style={{
                width: 10, height: 10, borderRadius: '50%', flexShrink: 0, marginTop: 5,
                background: n.is_read ? 'var(--border)' : 'var(--accent)',
                boxShadow: n.is_read ? 'none' : '0 0 8px var(--accent-glow)',
              }} />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)' }}>{n.title}</div>
                  <span className={`badge ${typeColor[n.type] || 'badge-blue'}`} style={{ flexShrink: 0, fontSize: '0.7rem' }}>{n.type}</span>
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 4 }}>{n.message}</p>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 6 }}>
                  {new Date(n.created_at).toLocaleString()}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                {!n.is_read && (
                  <button onClick={() => markRead(n.id)} title="Mark read" style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', padding: 4 }}>
                    <X size={14} />
                  </button>
                )}
                <button onClick={() => deleteNotif(n.id)} title="Delete" style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4 }}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } } .spin { animation: spin 0.8s linear infinite; }`}</style>
    </div>
  );
}
