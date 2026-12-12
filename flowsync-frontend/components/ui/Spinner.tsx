import React from 'react';
import { Loader2 } from 'lucide-react';

interface SpinnerProps {
    size?: number;
    color?: string;
    className?: string;
}

export default function Spinner({ size = 20, color = 'var(--accent)', className = '' }: SpinnerProps) {
    return (
        <>
            <Loader2
                size={size}
                color={color}
                className={`spinner ${className}`}
                style={{ flexShrink: 0 }}
            />
            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                .spinner { animation: spin 0.75s linear infinite; }
            `}</style>
        </>
    );
}
