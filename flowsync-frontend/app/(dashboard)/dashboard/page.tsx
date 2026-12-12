'use client';

import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, Activity, DollarSign, BarChart2, Copy, Loader2, RefreshCw } from 'lucide-react';
import { analyticsAPI, brokerAPI } from '@/lib/api/client';

interface Overview {
  total_pnl: number | null;
  win_rate: number | null;
  total_trades: number | null;
  active_relations: number | null;
}

interface Trade {
  id: string;
  symbol: string;
  side: string;
  qty: number;
  filled_avg_price: number | null;
  status: string;
  created_at: string;
}

interface AccountData {
  equity: number;
  cash: number;
  portfolio_value: number;
  buying_power: number;
}

export default function DashboardPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [account, setAccount] = useState<AccountData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [ovRes, trRes] = await Promise.allSettled([
        analyticsAPI.overview(),
        analyticsAPI.trades({ limit: 10 }),
      ]);
      if (ovRes.status === 'fulfilled') setOverview(ovRes.value.data);
      if (trRes.status === 'fulfilled') setTrades(trRes.value.data?.data || []);

      try {
        const accRes = await brokerAPI.getAccount();
        setAccount(accRes.data);
      } catch {}
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const fmt$ = (v: number) => v >= 0
    ? `+$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `-$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const pnlPositive = (overview?.total_pnl ?? 0) >= 0;

  const stats = [
    {
      label: 'Portfolio Value',
      value: account ? `$${Number(account.portfolio_value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—',
      icon: DollarSign,
      color: '#3b82f6',
    },
    {
      label: 'Total P&L',
      value: overview ? fmt$(overview.total_pnl) : '—',
      icon: pnlPositive ? TrendingUp : TrendingDown,
      color: pnlPositive ? 'var(--success)' : 'var(--danger)',
    },
    {
      label: 'Win Rate',
      value: overview ? `${(overview.win_rate ?? 0).toFixed(1)}%` : '—',
      icon: BarChart2,
      color: 'var(--warning)',
    },
    {
      label: 'Trades Copied',
      value: overview ? (overview.total_trades ?? 0).toString() : '—',
      icon: Copy,
      color: '#8b5cf6',
    },
    {
      label: 'Active Relations',
      value: overview ? (overview.active_relations ?? 0).toString() : '—',
      icon: Activity,
      color: 'var(--accent)',
    },
  ];

  return (
    <div>
      {/* Page header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
        <div>
          <h2 style={{ fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)' }}>Portfolio Overview</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 2 }}>Your real-time trading snapshot</p>
        </div>
        <button
          onClick={fetchData}
          className="btn btn-secondary"
          disabled={loading}
          style={{ gap: '0.5rem' }}
        >
          <RefreshCw size={15} className={loading ? 'spin' : ''} />
          Refresh
        </button>
      </div>

      {loading && !overview ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
          <Loader2 size={24} className="spin" />
        </div>
      ) : (
        <>
          {/* Stats grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            {stats.map((s) => (
              <div key={s.label} className="stat-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className="stat-label">{s.label}</span>
                  <div style={{
                    width: 32, height: 32, borderRadius: 8,
                    background: `${s.color}20`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <s.icon size={16} color={s.color} />
                  </div>
                </div>
                <div className="stat-value" style={{ color: s.label === 'Total P&L' ? (pnlPositive ? 'var(--success)' : 'var(--danger)') : 'var(--text-primary)' }}>
                  {s.value}
                </div>
              </div>
            ))}
          </div>

          {/* Recent trades */}
          <div className="card" style={{ marginTop: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)' }}>Recent Copied Trades</h3>
            </div>
            {trades.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                <Copy size={32} style={{ margin: '0 auto 0.75rem', opacity: 0.4 }} />
                <p>No trades yet. Connect a broker and set up copy relations to get started.</p>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      <th>Side</th>
                      <th>Qty</th>
                      <th>Price</th>
                      <th>Status</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trades.map((t) => (
                      <tr key={t.id}>
                        <td style={{ fontWeight: 600 }}>{t.symbol}</td>
                        <td>
                          <span className={`badge ${t.side === 'buy' ? 'badge-success' : 'badge-danger'}`}>
                            {t.side.toUpperCase()}
                          </span>
                        </td>
                        <td>{t.qty}</td>
                        <td>{t.filled_avg_price ? `$${t.filled_avg_price.toFixed(2)}` : '—'}</td>
                        <td>
                          <span className={`badge ${t.status === 'filled' ? 'badge-success' : t.status === 'failed' ? 'badge-danger' : 'badge-warning'}`}>
                            {t.status}
                          </span>
                        </td>
                        <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                          {new Date(t.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } } .spin { animation: spin 0.8s linear infinite; }`}</style>
    </div>
  );
}
