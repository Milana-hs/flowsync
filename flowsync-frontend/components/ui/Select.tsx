import React from 'react';

interface SelectOption {
    value: string;
    label: string;
    disabled?: boolean;
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
    label?: string;
    options: SelectOption[];
    error?: string;
    placeholder?: string;
}

export default function Select({
    label,
    options,
    error,
    placeholder,
    id,
    className = '',
    style,
    ...props
}: SelectProps) {
    const selectId = id || label?.toLowerCase().replace(/\s+/g, '_');

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
            {label && (
                <label
                    htmlFor={selectId}
                    style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)' }}
                >
                    {label}
                </label>
            )}
            <select
                id={selectId}
                className={`input ${className}`}
                style={{
                    cursor: 'pointer',
                    appearance: 'none',
                    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`,
                    backgroundRepeat: 'no-repeat',
                    backgroundPosition: 'right 0.875rem center',
                    paddingRight: '2.5rem',
                    borderColor: error ? 'var(--danger)' : undefined,
                    ...style,
                }}
                {...props}
            >
                {placeholder && (
                    <option value="" disabled>
                        {placeholder}
                    </option>
                )}
                {options.map((opt) => (
                    <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                        {opt.label}
                    </option>
                ))}
            </select>
            {error && (
                <span style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>{error}</span>
            )}
        </div>
    );
}
