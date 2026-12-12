'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, Plus, Loader2, TrendingUp, Trash2, Pencil, X, Check } from 'lucide-react';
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

export default function MastersPage() {
  const [masters, setMasters] = useState<Master[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', alpaca_account_id: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { loadMasters(); }, []);

  const loadMasters = async () => {
    setLoading(true);
    try {
      const res = await mastersAPI.list();
      setMasters(res.data?.data || []);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      await mastersAPI.create(form);
      setShowForm(false);
      setForm({ name: '', alpaca_account_id: '', description: '' });
      await loadMasters();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      setError(e?.response?.data?.error || 'Failed to create master');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this master trader?')) return;
    try {
      await mastersAPI.delete(id);
      setMasters((prev) => prev.filter((m) => m.id !== id));
    } catch {}
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)' }}>Master Traders</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 2 }}>Manage the traders you follow and copy</p>
        </div>
        <button onClick={() => setShowForm(true)} className="btn btn-primary" id="add_master_btn">
          <Plus size={16} /> Add Master
        </button>
      </div>

      {/* Add form */}
      {showForm && (
        <div className="card" style={{ marginBottom: '1.5rem', border: '1px solid var(--accent)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>New Master Trader</span>
            <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
              <X size={18} />
            </button>
          </div>
          {error && (
            <div style={{ padding: '0.75rem 1rem', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, color: 'var(--danger)', fontSize: '0.875rem', marginBottom: '1rem' }}>
              {error}
            </div>
          )}
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Display Name *</label>
                <input className="input" placeholder="e.g. Warren Buffett" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Alpaca Account ID *</label>
                <input className="input" placeholder="e.g. PA3XXXXXXXXXXXXX" value={form.alpaca_account_id} onChange={(e) => setForm({ ...form, alpaca_account_id: e.target.value })} required />
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Description</label>
              <input className="input" placeholder="Brief description of trading style" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setShowForm(false)} className="btn btn-secondary">Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? <Loader2 size={15} className="spin" /> : <Check size={15} />}
                {saving ? 'Creating...' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
          <Loader2 size={24} className="spin" />
        </div>
      ) : masters.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
          <Users size={40} style={{ margin: '0 auto 1rem', opacity: 0.3, color: 'var(--text-muted)' }} />
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>No master traders yet.</p>
          <button onClick={() => setShowForm(true)} className="btn btn-primary">
            <Plus size={16} /> Add your first master
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
          {masters.map((m) => (
            <div key={m.id} className="card" style={{ position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: 10,
                    background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    boxShadow: '0 0 12px var(--accent-glow)',
                  }}>
                    <TrendingUp size={18} color="#fff" />
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{m.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{m.alpaca_account_id}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                  <span className={`badge ${m.is_active ? 'badge-success' : 'badge-warning'}`}>
                    {m.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>

              {m.description && (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>{m.description}</p>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', marginBottom: '1rem' }}>
                {[
                  { label: 'P&L', value: `${(m.total_pnl ?? 0) >= 0 ? '+' : ''}$${(m.total_pnl ?? 0).toFixed(2)}` },
                  { label: 'Win Rate', value: `${(m.win_rate ?? 0).toFixed(1)}%` },
                  { label: 'Trades', value: (m.total_trades ?? 0).toString() },
                ].map((s) => (
                  <div key={s.label} style={{ textAlign: 'center', padding: '0.5rem', background: 'var(--bg-secondary)', borderRadius: 8 }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 2 }}>{s.label}</div>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)' }}>{s.value}</div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Link href={`/dashboard/masters/${m.id}`} className="btn btn-secondary" style={{ flex: 1, justifyContent: 'center', fontSize: '0.8rem' }}>
                  <Pencil size={13} /> Details
                </Link>
                <button onClick={() => handleDelete(m.id)} className="btn btn-danger" style={{ padding: '0.5rem 0.75rem' }}>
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
