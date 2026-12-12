'use client';

import { useEffect, useState } from 'react';
import { Loader2, Sun, Moon, Monitor, Check, Save, User, Lock } from 'lucide-react';
import { useThemeStore, useAuthStore } from '@/lib/store';
import api, { authAPI } from '@/lib/api/client';

const ACCENT_COLORS = [
  { name: 'Blue', value: 'blue', hex: '#3b82f6' },
  { name: 'Purple', value: 'purple', hex: '#8b5cf6' },
  { name: 'Green', value: 'green', hex: '#10b981' },
  { name: 'Orange', value: 'orange', hex: '#f59e0b' },
  { name: 'Rose', value: 'rose', hex: '#f43f5e' },
  { name: 'Cyan', value: 'cyan', hex: '#06b6d4' },
];

export default function SettingsPage() {
  const { theme, accent, setTheme, setAccent } = useThemeStore();
  const { user } = useAuthStore();
  const [saving, setSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState(false);
  const [profile, setProfile] = useState({ full_name: user?.full_name || '' });
  const [passwords, setPasswords] = useState({ old_password: '', new_password: '', confirm: '' });

  useEffect(() => {
    // Sync prefs with backend
    const syncPrefs = async () => {
      try {
        await api.patch('/users/me/preferences', {
          theme: theme === 'system' ? 'dark' : theme,
          accent_color: accent,
        });
      } catch {}
    };
    syncPrefs();
  }, [theme, accent]);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authAPI.updateProfile({ full_name: profile.full_name });
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(''); setPwSuccess(false);
    if (passwords.new_password !== passwords.confirm) {
      setPwError('New passwords do not match');
      return;
    }
    if (passwords.new_password.length < 8) {
      setPwError('Password must be at least 8 characters');
      return;
    }
    try {
      await authAPI.changePassword({ old_password: passwords.old_password, new_password: passwords.new_password });
      setPwSuccess(true);
      setPasswords({ old_password: '', new_password: '', confirm: '' });
      setTimeout(() => setPwSuccess(false), 3000);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      setPwError(e?.response?.data?.error || 'Failed to update password');
    }
  };

  return (
    <div style={{ maxWidth: 640 }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)' }}>Settings</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 2 }}>Manage your preferences and account</p>
      </div>

      {/* Theme */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <h3 style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: '1.25rem' }}>Appearance</h3>

        <div style={{ marginBottom: '1.25rem' }}>
          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.625rem' }}>Theme</label>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {[
              { value: 'dark', icon: Moon, label: 'Dark' },
              { value: 'light', icon: Sun, label: 'Light' },
              { value: 'system', icon: Monitor, label: 'System' },
            ].map((t) => (
              <button key={t.value} id={`theme_${t.value}`}
                onClick={() => setTheme(t.value as 'dark' | 'light' | 'system')}
                style={{
                  flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                  padding: '0.75rem', borderRadius: 10, cursor: 'pointer', border: 'none',
                  background: theme === t.value ? 'rgba(59,130,246,0.1)' : 'var(--bg-secondary)',
                  outline: theme === t.value ? '2px solid var(--accent)' : '1px solid var(--border)',
                  color: theme === t.value ? 'var(--accent)' : 'var(--text-secondary)',
                  transition: 'all 0.15s',
                }}>
                <t.icon size={18} />
                <span style={{ fontSize: '0.78rem', fontWeight: 500 }}>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.625rem' }}>Accent Color</label>
          <div style={{ display: 'flex', gap: '0.625rem', flexWrap: 'wrap' }}>
            {ACCENT_COLORS.map((c) => (
              <button key={c.value} id={`accent_${c.value}`}
                onClick={() => setAccent(c.value)}
                title={c.name}
                style={{
                  width: 36, height: 36, borderRadius: 8,
                  background: c.hex, cursor: 'pointer', border: 'none',
                  outline: accent === c.value ? `3px solid ${c.hex}` : '2px solid transparent',
                  outlineOffset: 2,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: accent === c.value ? `0 0 16px ${c.hex}60` : 'none',
                  transition: 'all 0.15s',
                }}>
                {accent === c.value && <Check size={16} color="#fff" />}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Profile */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <h3 style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <User size={16} /> Profile
        </h3>
        <form onSubmit={handleProfileSave} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Full Name</label>
            <input className="input" id="settings_full_name" value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Email</label>
            <input className="input" value={user?.email || ''} disabled style={{ opacity: 0.6 }} />
          </div>
          <button type="submit" id="save_profile_btn" className="btn btn-primary" disabled={saving} style={{ alignSelf: 'flex-end', gap: 6 }}>
            {saving ? <Loader2 size={15} className="spin" /> : profileSaved ? <Check size={15} /> : <Save size={15} />}
            {profileSaved ? 'Saved!' : saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>

      {/* Password */}
      <div className="card">
        <h3 style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Lock size={16} /> Change Password
        </h3>
        {pwError && (
          <div style={{ padding: '0.75rem 1rem', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, color: 'var(--danger)', fontSize: '0.875rem', marginBottom: '1rem' }}>
            {pwError}
          </div>
        )}
        {pwSuccess && (
          <div style={{ padding: '0.75rem 1rem', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, color: 'var(--success)', fontSize: '0.875rem', marginBottom: '1rem' }}>
            Password updated successfully!
          </div>
        )}
        <form onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {[
            { id: 'old_pw', label: 'Current Password', key: 'old_password' },
            { id: 'new_pw', label: 'New Password', key: 'new_password' },
            { id: 'confirm_pw', label: 'Confirm New Password', key: 'confirm' },
          ].map((f) => (
            <div key={f.key}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>{f.label}</label>
              <input id={f.id} type="password" className="input" value={(passwords as Record<string, string>)[f.key]}
                onChange={(e) => setPasswords({ ...passwords, [f.key]: e.target.value })} required />
            </div>
          ))}
          <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-end', gap: 6 }}>
            <Lock size={15} /> Update Password
          </button>
        </form>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } } .spin { animation: spin 0.8s linear infinite; }`}</style>
    </div>
  );
}
