import axios from 'axios';

const api = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api',
    headers: { 'Content-Type': 'application/json' },
});

// Attach JWT from localStorage
api.interceptors.request.use((config) => {
    if (typeof window !== 'undefined') {
        const token = localStorage.getItem('access_token');
        if (token) config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Auto-refresh on 401
api.interceptors.response.use(
    (res) => res,
    async (error) => {
        if (error.response?.status === 401 && typeof window !== 'undefined') {
            const refresh = localStorage.getItem('refresh_token');
            if (refresh) {
                try {
                    const res = await axios.post(
                        `${process.env.NEXT_PUBLIC_API_URL}/auth/refresh`,
                        { refresh_token: refresh }
                    );
                    localStorage.setItem('access_token', res.data.access_token);
                    localStorage.setItem('refresh_token', res.data.refresh_token);
                    error.config.headers.Authorization = `Bearer ${res.data.access_token}`;
                    return api(error.config);
                } catch {
                    localStorage.clear();
                    window.location.href = '/login';
                }
            }
        }
        return Promise.reject(error);
    }
);

export default api;

// Typed API methods
export const authAPI = {
    register: (data: { email: string; password: string; full_name: string }) =>
        api.post('/auth/register', data),
    login: (data: { email: string; password: string }) =>
        api.post('/auth/login', data),
    logout: (refreshToken: string) =>
        api.post('/auth/logout', { refresh_token: refreshToken }),
    me: () => api.get('/users/me'),
    updateProfile: (data: { full_name: string }) => api.patch('/users/me', data),
    changePassword: (data: { old_password: string; new_password: string }) =>
        api.patch('/users/me/password', data),
};

export const brokerAPI = {
    connect: (data: { api_key: string; api_secret: string; is_paper: boolean }) =>
        api.post('/broker/connect', data),
    getAccount: () => api.get('/broker/account'),
    status: () => api.get('/broker/status'),
    disconnect: () => api.delete('/broker/disconnect'),
};

export const mastersAPI = {
    list: () => api.get('/masters'),
    getById: (id: string) => api.get(`/masters/${id}`),
    create: (data: object) => api.post('/masters', data),
    update: (id: string, data: object) => api.put(`/masters/${id}`, data),
    delete: (id: string) => api.delete(`/masters/${id}`),
};

export const copyAPI = {
    list: () => api.get('/copy-relations'),
    create: (data: object) => api.post('/copy-relations', data),
    pause: (id: string) => api.post(`/copy-relations/${id}/pause`),
    resume: (id: string) => api.post(`/copy-relations/${id}/resume`),
    stop: (id: string) => api.delete(`/copy-relations/${id}`),
};

export const analyticsAPI = {
    overview: () => api.get('/analytics/overview'),
    pnlChart: (days = 30) => api.get(`/analytics/pnl-chart?days=${days}`),
    trades: (params?: { status?: string; limit?: number; offset?: number }) =>
        api.get('/analytics/trades', { params }),
};

export const notificationsAPI = {
    list: () => api.get('/notifications'),
};
