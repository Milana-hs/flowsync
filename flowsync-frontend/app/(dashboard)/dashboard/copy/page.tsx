'use client';

import { useEffect, useState } from 'react';
import { Plus, Loader2, Play, Pause, Trash2, Copy, ChevronRight, X, Check, AlertTriangle } from 'lucide-react';
import { copyAPI, mastersAPI, brokerAPI } from '@/lib/api/client';
import Link from 'next/link';

interface CopyRelation {
  id: string;
  master_trader_id: string;
  copy_mode: string;
  lot_multiplier: number;
  max_daily_loss_usd: number | null;
  max_open_trades: number;
  is_active: boolean;
  is_paused: boolean;
  created_at: string;
}

interface Master {
  id: string;
  name: string;
  alpaca_account_id: string;
}

const STEPS = ['Select Master', 'Copy Mode', 'Risk Limits', 'Confirm'];
const MODES = [
  { value: 'mirror', label: 'Mirror', desc: 'Copy exactly what the master does (qty × multiplier)' },
  { value: 'proportional', label: 'Proportional', desc: 'Copy proportional to your account size' },
  { value: 'fixed_lot', label: 'Fixed Lot', desc: 'Always trade a fixed number of shares' },
  { value: 'fixed_risk', label: 'Fixed Risk', desc: 'Risk a fixed dollar amount per trade' },
];

const relationStatus = (r: CopyRelation) =>
  !r.is_active ? 'stopped' : r.is_paused ? 'paused' : 'active';

export default function CopyPage() {
  const [relations, setRelations] = useState<CopyRelation[]>([]);
  const [masters, setMasters] = useState<Master[]>([]);
  const [brokerAccountId, setBrokerAccountId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showWizard, setShowWizard] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    master_trader_id: '',
    copy_mode: 'proportional',
    lot_multiplier: 1.0,
    max_daily_loss_usd: 500,
    max_open_trades: 10,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [crRes, mRes, bRes] = await Promise.allSettled([
        copyAPI.list(),
        mastersAPI.list(),
        brokerAPI.getAccount(),
      ]);
      if (crRes.status === 'fulfilled') setRelations(crRes.value.data?.data || []);
      if (mRes.status === 'fulfilled') setMasters(mRes.value.data?.data || []);
      if (bRes.status === 'fulfilled' && bRes.value.data?.id) {
        setBrokerAccountId(bRes.value.data.id);
      }
    } finally {
      setLoading(false);
    }
  };

  const resetWizard = () => {
    setShowWizard(false);
    setStep(0);
    setError('');
    setForm({ master_trader_id: '', copy_mode: 'proportional', lot_multiplier: 1.0, max_daily_loss_usd: 500, max_open_trades: 10 });
  };

  const handleCreate = async () => {
    if (!brokerAccountId) {
      setError('No broker account connected. Please connect a broker first.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await copyAPI.create({
        master_trader_id: form.master_trader_id,
        follower_broker_account_id: brokerAccountId,
        copy_mode: form.copy_mode,
        lot_multiplier: form.lot_multiplier,
        max_daily_loss_usd: form.max_daily_loss_usd,
        max_open_trades: form.max_open_trades,
      });
      resetWizard();
      await loadData();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      setError(e?.response?.data?.error || 'Failed to create copy relation');
    } finally {
      setSaving(false);
    }
  };

  const selectedMaster = masters.find((m) => m.id === form.master_trader_id);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)' }}>Copy Trading</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 2 }}>Manage your copy trading relationships</p>
        </div>
        <button onClick={() => setShowWizard(true)} className="btn btn-primary" id="new_copy_btn" disabled={!brokerAccountId}>
          <Plus size={16} /> New Copy Relation
        </button>
      </div>

      {/* No broker warning */}
      {!loading && !brokerAccountId && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.875rem 1.25rem',
          background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.3)',
          borderRadius: 10, marginBottom: '1.5rem',
        }}>
          <AlertTriangle size={16} color="var(--warning)" style={{ flexShrink: 0 }} />
          <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            No broker connected.{' '}
            <Link href="/dashboard/broker" style={{ color: 'var(--accent)', fontWeight: 600 }}>Connect Alpaca</Link>
            {' '}before creating copy relations.
          </span>
        </div>
      )}

      {/* Wizard */}
      {showWizard && (
        <div className="card" style={{ marginBottom: '1.5rem', border: '1px solid var(--accent)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <div>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>New Copy Relation</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--accent)' }}>Step {step + 1} of {STEPS.length}: {STEPS[step]}</div>
            </div>
            <button onClick={resetWizard} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
              <X size={18} />
            </button>
          </div>

          {/* Progress bar */}
          <div style={{ display: 'flex', gap: 4, marginBottom: '1.5rem' }}>
            {STEPS.map((s, i) => (
              <div key={s} style={{ flex: 1, height: 4, borderRadius: 2, background: i <= step ? 'var(--accent)' : 'var(--border)', transition: 'background 0.3s' }} />
            ))}
          </div>

          {error && (
            <div style={{ padding: '0.75rem 1rem', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, color: 'var(--danger)', fontSize: '0.875rem', marginBottom: '1rem' }}>
              {error}
            </div>
          )}

          {/* Step 0 — select master */}
          {step === 0 && (
            <div>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>Select a master trader to copy:</p>
              {masters.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No master traders yet. <Link href="/dashboard/masters" style={{ color: 'var(--accent)' }}>Add one first.</Link></p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {masters.map((m) => (
                    <button key={m.id} onClick={() => setForm({ ...form, master_trader_id: m.id })}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '0.875rem 1rem', borderRadius: 10, cursor: 'pointer',
                        background: form.master_trader_id === m.id ? 'rgba(59,130,246,0.08)' : 'var(--bg-secondary)',
                        border: `1px solid ${form.master_trader_id === m.id ? 'var(--accent)' : 'var(--border)'}`,
                        transition: 'all 0.15s',
                      }}>
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{m.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{m.alpaca_account_id}</div>
                      </div>
                      {form.master_trader_id === m.id && <Check size={16} color="var(--accent)" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 1 — copy mode */}
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
              {MODES.map((mode) => (
                <button key={mode.value} onClick={() => setForm({ ...form, copy_mode: mode.value })}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '0.875rem 1rem', borderRadius: 10, cursor: 'pointer', textAlign: 'left',
                    background: form.copy_mode === mode.value ? 'rgba(59,130,246,0.08)' : 'var(--bg-secondary)',
                    border: `1px solid ${form.copy_mode === mode.value ? 'var(--accent)' : 'var(--border)'}`,
                  }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.875rem' }}>{mode.label}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>{mode.desc}</div>
                  </div>
                  {form.copy_mode === mode.value && <Check size={16} color="var(--accent)" />}
                </button>
              ))}
              <div style={{ marginTop: '0.5rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Lot multiplier / size
                </label>
                <input type="number" className="input" min={0.01} step={0.01} value={form.lot_multiplier}
                  onChange={(e) => setForm({ ...form, lot_multiplier: parseFloat(e.target.value) || 1 })} />
              </div>
            </div>
          )}

          {/* Step 2 — risk limits */}
          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Max Daily Loss ($)
                </label>
                <input type="number" className="input" min={0} step={10} value={form.max_daily_loss_usd}
                  onChange={(e) => setForm({ ...form, max_daily_loss_usd: parseFloat(e.target.value) || 0 })} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Max Open Trades
                </label>
                <input type="number" className="input" min={1} max={100} step={1} value={form.max_open_trades}
                  onChange={(e) => setForm({ ...form, max_open_trades: parseInt(e.target.value) || 10 })} />
              </div>
            </div>
          )}

          {/* Step 3 — confirm */}
          {step === 3 && (
            <div className="card" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
              <h4 style={{ fontWeight: 600, marginBottom: '0.75rem', color: 'var(--text-primary)' }}>Summary</h4>
              {[
                { label: 'Master', value: selectedMaster?.name || form.master_trader_id },
                { label: 'Copy Mode', value: form.copy_mode.replace(/_/g, ' ') },
                { label: 'Lot Multiplier', value: form.lot_multiplier.toString() },
                { label: 'Max Daily Loss', value: `$${form.max_daily_loss_usd}` },
                { label: 'Max Open Trades', value: form.max_open_trades.toString() },
              ].map((row) => (
                <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0', borderBottom: '1px solid var(--border-subtle)' }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>{row.label}</span>
                  <span style={{ color: 'var(--text-primary)', fontWeight: 500, fontSize: '0.875rem', textTransform: 'capitalize' }}>{row.value}</span>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
            <button onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} className="btn btn-secondary">Back</button>
            {step < 3 ? (
              <button onClick={() => setStep((s) => s + 1)} disabled={step === 0 && !form.master_trader_id} className="btn btn-primary">
                Next <ChevronRight size={15} />
              </button>
            ) : (
              <button onClick={handleCreate} disabled={saving} className="btn btn-primary">
                {saving ? <Loader2 size={15} className="spin" /> : <Check size={15} />}
                {saving ? 'Creating...' : 'Create'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Relations list */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
          <Loader2 size={24} className="spin" />
        </div>
      ) : relations.length === 0 && !showWizard ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
          <Copy size={40} style={{ margin: '0 auto 1rem', opacity: 0.3, color: 'var(--text-muted)' }} />
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>No copy relations yet. Connect a broker and add a master trader to get started.</p>
          <button onClick={() => setShowWizard(true)} className="btn btn-primary" disabled={!brokerAccountId}>
            <Plus size={16} /> Create your first copy relation
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {relations.map((r) => {
            const status = relationStatus(r);
            const masterName = masters.find((m) => m.id === r.master_trader_id)?.name;
            return (
              <div key={r.id} className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                    {masterName || r.master_trader_id.slice(0, 8) + '…'}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {r.copy_mode.replace(/_/g, ' ')} · ×{r.lot_multiplier}
                    {r.max_daily_loss_usd ? ` · max loss $${r.max_daily_loss_usd}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span className={`badge ${status === 'active' ? 'badge-success' : status === 'paused' ? 'badge-warning' : 'badge-danger'}`}>
                    {status}
                  </span>
                  {status === 'active' && (
                    <button onClick={() => copyAPI.pause(r.id).then(loadData)} className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
                      <Pause size={13} /> Pause
                    </button>
                  )}
                  {status === 'paused' && (
                    <button onClick={() => copyAPI.resume(r.id).then(loadData)} className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
                      <Play size={13} /> Resume
                    </button>
                  )}
                  <button onClick={() => copyAPI.stop(r.id).then(loadData)} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '0.35rem' }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } } .spin { animation: spin 0.8s linear infinite; }`}</style>
    </div>
  );
}
