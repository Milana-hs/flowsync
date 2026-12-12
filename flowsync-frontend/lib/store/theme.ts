'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ThemeState {
    theme: 'light' | 'dark' | 'system';
    accent: string;
    setTheme: (theme: 'light' | 'dark' | 'system') => void;
    setAccent: (accent: string) => void;
}

export const useThemeStore = create<ThemeState>()(
    persist(
        (set) => ({
            theme: 'dark',
            accent: 'blue',
            setTheme: (theme) => {
                const resolved = theme === 'system'
                    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
                    : theme;
                document.documentElement.setAttribute('data-theme', resolved);
                localStorage.setItem('theme', resolved);
                set({ theme });
            },
            setAccent: (accent) => {
                document.documentElement.setAttribute('data-accent', accent);
                localStorage.setItem('accent', accent);
                set({ accent });
            },
        }),
        { name: 'flowsync-theme' }
    )
);
