import React from 'react';
import Spinner from './Spinner';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: Variant;
    size?: Size;
    loading?: boolean;
    icon?: React.ReactNode;
    children?: React.ReactNode;
}

const sizeStyles: Record<Size, React.CSSProperties> = {
    sm: { padding: '0.35rem 0.75rem', fontSize: '0.8rem' },
    md: { padding: '0.5rem 1.25rem', fontSize: '0.875rem' },
    lg: { padding: '0.75rem 1.75rem', fontSize: '1rem' },
};

const variantClass: Record<Variant, string> = {
    primary: 'btn btn-primary',
    secondary: 'btn btn-secondary',
    danger: 'btn btn-danger',
    ghost: 'btn btn-secondary',
};

export default function Button({
    variant = 'primary',
    size = 'md',
    loading = false,
    icon,
    children,
    disabled,
    style,
    className = '',
    ...props
}: ButtonProps) {
    return (
        <button
            className={`${variantClass[variant]} ${className}`}
            disabled={disabled || loading}
            style={{ ...sizeStyles[size], ...style }}
            {...props}
        >
            {loading ? <Spinner size={14} color="currentColor" /> : icon}
            {children}
        </button>
    );
}
