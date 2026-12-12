'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, TrendingUp, Loader2, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { mastersAPI } from '@/lib/api/client';

interface Master {
  id: string;
  name: string;
  alpaca_account_id: string;
  description: string;
  is_active: boolean;
  total_pnl: number;
  win_rate: number;
  total_trades: number;
  created_at: string;
}

export default function MasterDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [master, setMaster] = useState<Master | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    mastersAPI.getById(id)
      .then((res) => setMaster(res.data))
      .catch(() => router.push('/dashboard/masters'))
      .finally(() => setLoading(false));
  }, [id, router]);

  const handleDelete = async () => {
    if (!confirm('Delete this master trader?')) return;
    await mastersAPI.delete(id);
    router.push('/dashboard/masters');
  };

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
      <Loader2 size={24} className="spin" />
    </div>
  );

  if (!master) return null;

  return (
    <div style={{ maxWidth: 700 }}>
      <Link href="/dashboard/masters" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem', textDecoration: 'none' }}>
        <ArrowLeft size={14} /> Back to Masters
      </Link>

      <div className="card" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
            <div style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 20px var(--accent-glow)' }}>
              <TrendingUp size={22} color="#fff" />
            </div>
            <div>
              <h2 style={{ fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)' }}>{master.name}</h2>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{master.alpaca_account_id}</div>
            </div>
          </div>
          <button onClick={handleDelete} className="btn btn-danger" style={{ gap: 6 }}>
            <Trash2 size={14} /> Delete
          </button>
        </div>

        {master.description && (
          <p style={{ marginTop: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{master.description}</p>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
        {[
          { label: 'Total P&L', value: `${master.total_pnl >= 0 ? '+' : ''}$${master.total_pnl.toFixed(2)}`, color: master.total_pnl >= 0 ? 'var(--success)' : 'var(--danger)' },
          { label: 'Win Rate', value: `${master.win_rate.toFixed(1)}%`, color: 'var(--warning)' },
          { label: 'Total Trades', value: master.total_trades.toString(), color: 'var(--accent)' },
        ].map((s) => (
          <div key={s.label} className="stat-card">
            <div className="stat-label">{s.label}</div>
            <div className="stat-value" style={{ fontSize: '1.5rem', marginTop: '0.5rem', color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Joined: {new Date(master.created_at).toLocaleDateString()}</p>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.25rem' }}>
          Status: <span className={`badge ${master.is_active ? 'badge-success' : 'badge-warning'}`}>{master.is_active ? 'Active' : 'Inactive'}</span>
        </p>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } } .spin { animation: spin 0.8s linear infinite; }`}</style>
    </div>
  );
}
