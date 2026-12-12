import React from 'react';

type BadgeVariant = 'success' | 'danger' | 'warning' | 'blue' | 'default';

interface BadgeProps {
    variant?: BadgeVariant;
    children: React.ReactNode;
    style?: React.CSSProperties;
    className?: string;
}

const variantClass: Record<BadgeVariant, string> = {
    success: 'badge badge-success',
    danger: 'badge badge-danger',
    warning: 'badge badge-warning',
    blue: 'badge badge-blue',
    default: 'badge',
};

export default function Badge({ variant = 'default', children, style, className = '' }: BadgeProps) {
    return (
        <span className={`${variantClass[variant]} ${className}`} style={style}>
            {children}
        </span>
    );
}
