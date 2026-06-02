import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '../lib/api';

const useStore = create(
  persist(
    (set, get) => ({
      // ── Auth state ──────────────────────────────────────────
      token: null,
      user: null,
      isAuthenticated: false,

      login: (token, user) => set({ token, user, isAuthenticated: true }),
      logout: () => {
        set({ token: null, user: null, isAuthenticated: false });
        localStorage.removeItem('codepath-storage');
      },
      updateUser: (userData) => set(state => ({
        user: { ...state.user, ...userData }
      })),

      // ── Dashboard state ────────────────────────────────────
      dashboard: null,
      dueCount: 0,
      setDashboard: (data) => set({ dashboard: data }),
      setDueCount: (count) => set({ dueCount: count }),

      // ── Roadmap state ──────────────────────────────────────
      activeRoadmap: null,
      setActiveRoadmap: (roadmap) => set({ activeRoadmap: roadmap }),

      // ── Diagnostic state ───────────────────────────────────
      diagnosticSession: null,
      setDiagnosticSession: (session) => set({ diagnosticSession: session }),

      // ── Notification state ─────────────────────────────────
      notifications: [],
      addNotification: (notif) => set(state => ({
        notifications: [{ id: Date.now(), ...notif }, ...state.notifications.slice(0, 9)],
      })),
    }),
    {
      name: 'codepath-storage',
      partialize: (state) => ({ token: state.token, user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
);

export default useStore;
