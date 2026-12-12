import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
    hint?: string;
}

export default function Input({ label, error, hint, id, className = '', style, ...props }: InputProps) {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, '_');

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
            {label && (
                <label
                    htmlFor={inputId}
                    style={{
                        fontSize: '0.8rem',
                        fontWeight: 500,
                        color: 'var(--text-secondary)',
                    }}
                >
                    {label}
                </label>
            )}
            <input
                id={inputId}
                className={`input ${className}`}
                style={{
                    borderColor: error ? 'var(--danger)' : undefined,
                    boxShadow: error ? '0 0 0 3px rgba(239,68,68,0.15)' : undefined,
                    ...style,
                }}
                {...props}
            />
            {error && (
                <span style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>{error}</span>
            )}
            {hint && !error && (
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{hint}</span>
            )}
        </div>
    );
}
