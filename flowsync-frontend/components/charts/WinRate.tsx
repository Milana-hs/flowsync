'use client';

import { RadialBarChart, RadialBar, ResponsiveContainer } from 'recharts';

interface WinRateProps {
    winRate: number;
    size?: number;
}

export default function WinRate({ winRate, size = 160 }: WinRateProps) {
    const data = [
        { name: 'Losses', value: 100, fill: 'var(--border)' },
        { name: 'Wins', value: winRate, fill: 'var(--accent)' },
    ];

    return (
        <div style={{ position: 'relative', width: size, height: size }}>
            <ResponsiveContainer width="100%" height="100%">
                <RadialBarChart
                    innerRadius="65%"
                    outerRadius="100%"
                    data={data}
                    startAngle={90}
                    endAngle={-270}
                >
                    <RadialBar dataKey="value" cornerRadius={4} background={{ fill: 'var(--bg-secondary)' }} />
                </RadialBarChart>
            </ResponsiveContainer>
            {/* Center label */}
            <div
                style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    textAlign: 'center',
                    pointerEvents: 'none',
                }}
            >
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>
                    {winRate.toFixed(0)}%
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    win rate
                </div>
            </div>
        </div>
    );
}
