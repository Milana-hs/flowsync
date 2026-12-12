'use client';

import { useEffect, useState } from 'react';
import { Link2, Shield, Loader2, Trash2, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { brokerAPI } from '@/lib/api/client';

interface BrokerAccount {
  equity: number;
  cash: number;
  portfolio_value: number;
  buying_power: number;
  currency?: string;
}

interface BrokerStatus {
  connected: boolean;
  is_paper: boolean;
  broker: string;
}

export default function BrokerPage() {
  const [status, setStatus] = useState<BrokerStatus | null>(null);
  const [account, setAccount] = useState<BrokerAccount | null>(null);
  const [form, setForm] = useState({ api_key: '', api_secret: '', is_paper: true });
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadStatus();
  }, []);

  const loadStatus = async () => {
    setPageLoading(true);
    try {
      const [sRes, aRes] = await Promise.allSettled([brokerAPI.status(), brokerAPI.getAccount()]);
      if (sRes.status === 'fulfilled') setStatus(sRes.value.data);
      if (aRes.status === 'fulfilled') setAccount(aRes.value.data);
    } finally {
      setPageLoading(false);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setSuccess('');
    setLoading(true);
    try {
      await brokerAPI.connect(form);
      setSuccess('Broker connected successfully!');
      await loadStatus();
      setForm({ api_key: '', api_secret: '', is_paper: true });
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      setError(e?.response?.data?.error || 'Failed to connect broker');
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Disconnect broker? This will stop all copy trading.')) return;
    try {
      await brokerAPI.disconnect();
      setStatus(null);
      setAccount(null);
    } catch {}
  };

  const fmt$ = (v: number) => `$${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  if (pageLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', color: 'var(--text-muted)' }}>
        <Loader2 size={24} className="spin" />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 700 }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)' }}>Broker Connection</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 2 }}>Connect your Alpaca account to enable copy trading</p>
      </div>

      {/* Connection status */}
      {status && (
        <div className="card" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              background: status.connected ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              {status.connected ? <CheckCircle size={20} color="var(--success)" /> : <XCircle size={20} color="var(--danger)" />}
            </div>
            <div>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Alpaca {status.is_paper ? '(Paper)' : '(Live)'}</div>
              <div style={{ fontSize: '0.8rem', color: status.connected ? 'var(--success)' : 'var(--danger)' }}>
                {status.connected ? 'Connected' : 'Disconnected'}
              </div>
            </div>
          </div>
          <button onClick={handleDisconnect} className="btn btn-danger" style={{ gap: 6 }}>
            <Trash2 size={14} /> Disconnect
          </button>
        </div>
      )}

      {/* Account stats */}
      {account && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
          {[
            { label: 'Equity', value: fmt$(account.equity) },
            { label: 'Cash', value: fmt$(account.cash) },
            { label: 'Portfolio Value', value: fmt$(account.portfolio_value) },
            { label: 'Buying Power', value: fmt$(account.buying_power) },
          ].map((s) => (
            <div key={s.label} className="stat-card">
              <div className="stat-label">{s.label}</div>
              <div className="stat-value" style={{ fontSize: '1.4rem', marginTop: '0.5rem' }}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Connect form */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(59,130,246,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Link2 size={18} color="var(--accent)" />
          </div>
          <div>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{status ? 'Update Connection' : 'Connect Alpaca'}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>API credentials are encrypted with AES-256</div>
          </div>
        </div>

        {error && (
          <div style={{ display: 'flex', gap: 8, padding: '0.75rem 1rem', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, color: 'var(--danger)', fontSize: '0.875rem', marginBottom: '1rem', alignItems: 'center' }}>
            <AlertCircle size={16} /> {error}
          </div>
        )}
        {success && (
          <div style={{ display: 'flex', gap: 8, padding: '0.75rem 1rem', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, color: 'var(--success)', fontSize: '0.875rem', marginBottom: '1rem', alignItems: 'center' }}>
            <CheckCircle size={16} /> {success}
          </div>
        )}

        <form onSubmit={handleConnect} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>API Key</label>
            <input
              id="broker_api_key"
              type="text"
              className="input"
              placeholder="PKXXXXXXXXXXXXXXXX"
              value={form.api_key}
              onChange={(e) => setForm({ ...form, api_key: e.target.value })}
              required
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>API Secret</label>
            <input
              id="broker_api_secret"
              type="password"
              className="input"
              placeholder="••••••••••••••••••••••••••••••••"
              value={form.api_secret}
              onChange={(e) => setForm({ ...form, api_secret: e.target.value })}
              required
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: '0.75rem 1rem', background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 8 }}>
            <input
              id="broker_is_paper"
              type="checkbox"
              checked={form.is_paper}
              onChange={(e) => setForm({ ...form, is_paper: e.target.checked })}
              style={{ width: 16, height: 16, accentColor: 'var(--accent)' }}
            />
            <div>
              <div style={{ fontWeight: 500, fontSize: '0.875rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Shield size={14} color="var(--warning)" />
                Paper trading mode
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Use simulated trading (recommended for testing)</div>
            </div>
          </label>

          <button
            type="submit"
            id="broker_connect_btn"
            className="btn btn-primary"
            disabled={loading}
            style={{ justifyContent: 'center' }}
          >
            {loading ? <Loader2 size={16} className="spin" /> : <Link2 size={16} />}
            {loading ? 'Connecting...' : 'Connect Broker'}
          </button>
        </form>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } } .spin { animation: spin 0.8s linear infinite; }`}</style>
    </div>
  );
}
