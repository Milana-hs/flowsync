'use client';

import { useEffect, useState } from 'react';
import { Loader2, TrendingUp } from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, RadialBarChart, RadialBar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { analyticsAPI } from '@/lib/api/client';

interface Trade {
  id: string;
  symbol: string;
  side: string;
  qty: number;
  filled_avg_price: number | null;
  status: string;
  created_at: string;
}

interface Overview {
  total_pnl: number;
  win_rate: number;
  total_trades: number;
  active_relations: number;
}

interface PnLPoint {
  date: string;
  pnl: number;
  cumulative_pnl: number;
}

export default function AnalyticsPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [pnlData, setPnlData] = useState<PnLPoint[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);
      try {
        const [oRes, pRes, tRes] = await Promise.allSettled([
          analyticsAPI.overview(),
          analyticsAPI.pnlChart(days),
          analyticsAPI.trades({ limit: 50 }),
        ]);
        if (oRes.status === 'fulfilled') setOverview(oRes.value.data);
        if (pRes.status === 'fulfilled') setPnlData(pRes.value.data?.data || []);
        if (tRes.status === 'fulfilled') setTrades(tRes.value.data?.data || []);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [days]);

  const winRate = overview?.win_rate ?? 0;
  const donutData = [
    { name: 'Wins', value: winRate, fill: 'var(--success)' },
    { name: 'Losses', value: 100 - winRate, fill: 'var(--danger)' },
  ];

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', color: 'var(--text-muted)' }}>
        <Loader2 size={24} className="spin" />
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)' }}>Analytics</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 2 }}>Performance overview and trade history</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {[7, 30, 90].map((d) => (
            <button key={d} onClick={() => setDays(d)}
              className={`btn ${days === d ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '0.4rem 0.875rem', fontSize: '0.8rem' }}>
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Summary stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        {[
          { label: 'Total P&L', value: `${(overview?.total_pnl ?? 0) >= 0 ? '+' : ''}$${Math.abs(overview?.total_pnl ?? 0).toFixed(2)}`, color: (overview?.total_pnl ?? 0) >= 0 ? 'var(--success)' : 'var(--danger)' },
          { label: 'Win Rate', value: `${winRate.toFixed(1)}%`, color: 'var(--warning)' },
          { label: 'Total Trades', value: (overview?.total_trades ?? 0).toString(), color: 'var(--accent)' },
          { label: 'Active Relations', value: (overview?.active_relations ?? 0).toString(), color: '#8b5cf6' },
        ].map((s) => (
          <div key={s.label} className="stat-card">
            <div className="stat-label">{s.label}</div>
            <div className="stat-value" style={{ marginTop: '0.5rem', fontSize: '1.5rem', color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' as const }}>
        {/* Equity curve */}
        <div className="card">
          <h3 style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <TrendingUp size={16} color="var(--accent)" /> Equity Curve
          </h3>
          {pnlData.length === 0 ? (
            <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              No data for this period
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={pnlData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="pnlGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }} />
                <Area type="monotone" dataKey="cumulative_pnl" stroke="var(--accent)" fill="url(#pnlGrad)" strokeWidth={2} name="Cumulative P&L" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Win rate donut */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <h3 style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: '1rem', alignSelf: 'flex-start' }}>Win Rate</h3>
          <div style={{ position: 'relative', width: 160, height: 160 }}>
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart innerRadius="65%" outerRadius="100%" data={donutData} startAngle={90} endAngle={-270}>
                <RadialBar dataKey="value" cornerRadius={4} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', textAlign: 'center' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>{winRate.toFixed(0)}%</div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>win rate</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '1rem', marginTop: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--success)' }} /> Wins
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--danger)' }} /> Losses
            </div>
          </div>
        </div>
      </div>

      {/* Daily P&L bar chart */}
      {pnlData.length > 0 && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: '1rem' }}>Daily P&L</h3>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={pnlData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }} />
              <Bar dataKey="pnl" name="Daily P&L" radius={[4, 4, 0, 0]}
                fill="var(--accent)"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Trade history */}
      <div className="card">
        <h3 style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: '1rem' }}>Trade History</h3>
        {trades.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>No trades yet</div>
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
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {trades.map((t) => (
                  <tr key={t.id}>
                    <td style={{ fontWeight: 600 }}>{t.symbol}</td>
                    <td><span className={`badge ${t.side === 'buy' ? 'badge-success' : 'badge-danger'}`}>{t.side.toUpperCase()}</span></td>
                    <td>{t.qty}</td>
                    <td>{t.filled_avg_price ? `$${t.filled_avg_price.toFixed(2)}` : '—'}</td>
                    <td><span className={`badge ${t.status === 'filled' ? 'badge-success' : t.status === 'failed' ? 'badge-danger' : 'badge-warning'}`}>{t.status}</span></td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{new Date(t.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } } .spin { animation: spin 0.8s linear infinite; }`}</style>
    </div>
  );
}
