'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

type WSEvent = {
    type: string;
    payload: unknown;
};

type EventHandler = (payload: unknown) => void;

export function useWebSocket() {
    const ws = useRef<WebSocket | null>(null);
    const [connected, setConnected] = useState(false);
    const handlers = useRef<Map<string, EventHandler[]>>(new Map());
    const reconnectTimer = useRef<NodeJS.Timeout | null>(null);

    const connect = useCallback(() => {
        const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
        if (!token) return;

        const url = `${process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8080/api/ws'}?token=${token}`;
        const socket = new WebSocket(url);

        socket.onopen = () => {
            setConnected(true);
            if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
        };

        socket.onmessage = (e) => {
            try {
                const event: WSEvent = JSON.parse(e.data);
                const eventHandlers = handlers.current.get(event.type) || [];
                eventHandlers.forEach((h) => h(event.payload));
                // Also dispatch to '*' catch-all handlers
                const allHandlers = handlers.current.get('*') || [];
                allHandlers.forEach((h) => h(event));
            } catch { }
        };

        socket.onclose = () => {
            setConnected(false);
            // Auto-reconnect after 3 seconds
            reconnectTimer.current = setTimeout(connect, 3000);
        };

        socket.onerror = () => {
            socket.close();
        };

        ws.current = socket;
    }, []);

    useEffect(() => {
        connect();
        return () => {
            if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
            ws.current?.close();
        };
    }, [connect]);

    const on = useCallback((type: string, handler: EventHandler) => {
        if (!handlers.current.has(type)) handlers.current.set(type, []);
        handlers.current.get(type)!.push(handler);
        return () => {
            const list = handlers.current.get(type) || [];
            handlers.current.set(type, list.filter((h) => h !== handler));
        };
    }, []);

    return { connected, on };
}
