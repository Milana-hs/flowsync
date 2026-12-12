'use client';

import { create } from 'zustand';

export interface Notification {
    id: string;
    type: string;
    title: string;
    message: string;
    is_read: boolean;
    created_at: string;
}

interface NotificationsState {
    notifications: Notification[];
    unreadCount: number;
    setNotifications: (notifications: Notification[]) => void;
    addNotification: (notification: Notification) => void;
    markRead: (id: string) => void;
    markAllRead: () => void;
    removeNotification: (id: string) => void;
}

export const useNotificationsStore = create<NotificationsState>((set, get) => ({
    notifications: [],
    unreadCount: 0,

    setNotifications: (notifications) =>
        set({
            notifications,
            unreadCount: notifications.filter((n) => !n.is_read).length,
        }),

    addNotification: (notification) => {
        const notifications = [notification, ...get().notifications];
        set({ notifications, unreadCount: notifications.filter((n) => !n.is_read).length });
    },

    markRead: (id) => {
        const notifications = get().notifications.map((n) =>
            n.id === id ? { ...n, is_read: true } : n
        );
        set({ notifications, unreadCount: notifications.filter((n) => !n.is_read).length });
    },

    markAllRead: () => {
        const notifications = get().notifications.map((n) => ({ ...n, is_read: true }));
        set({ notifications, unreadCount: 0 });
    },

    removeNotification: (id) => {
        const notifications = get().notifications.filter((n) => n.id !== id);
        set({ notifications, unreadCount: notifications.filter((n) => !n.is_read).length });
    },
}));
