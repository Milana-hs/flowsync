'use client';

import React from 'react';

interface ToggleProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label?: string;
    description?: string;
    disabled?: boolean;
    id?: string;
}

export default function Toggle({ checked, onChange, label, description, disabled = false, id }: ToggleProps) {
    const toggleId = id || `toggle_${Math.random().toString(36).slice(2, 7)}`;

    return (
        <label
            htmlFor={toggleId}
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.875rem',
                cursor: disabled ? 'not-allowed' : 'pointer',
                opacity: disabled ? 0.5 : 1,
            }}
        >
            <input
                type="checkbox"
                id={toggleId}
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                disabled={disabled}
                style={{ display: 'none' }}
            />
            {/* Track */}
            <div
                style={{
                    position: 'relative',
                    width: 42,
                    height: 24,
                    borderRadius: 12,
                    background: checked ? 'var(--accent)' : 'var(--border)',
                    transition: 'background 0.2s',
                    flexShrink: 0,
                    boxShadow: checked ? '0 0 8px var(--accent-glow)' : 'none',
                }}
            >
                {/* Thumb */}
                <div
                    style={{
                        position: 'absolute',
                        top: 3,
                        left: checked ? 21 : 3,
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        background: '#fff',
                        transition: 'left 0.2s',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                    }}
                />
            </div>
            {(label || description) && (
                <div>
                    {label && (
                        <div style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                            {label}
                        </div>
                    )}
                    {description && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                            {description}
                        </div>
                    )}
                </div>
            )}
        </label>
    );
}
