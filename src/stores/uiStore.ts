import { create } from 'zustand';
import type { TouchType } from '@/types/database';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'error' | 'love';
}

interface UiState {
  themeMode: 'light' | 'dark' | 'system';
  toasts: ToastItem[];
  activeTouchEffect: { type: TouchType; senderName: string; message?: string | null } | null;
  setThemeMode: (mode: 'light' | 'dark' | 'system') => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  removeToast: (id: string) => void;
  triggerTouchEffect: (effect: { type: TouchType; senderName: string; message?: string | null }) => void;
  clearTouchEffect: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  themeMode: 'light',
  toasts: [],
  activeTouchEffect: null,
  setThemeMode: (mode) => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
    root.classList.toggle('dark', isDark);
    set({ themeMode: mode });
  },
  addToast: (toast) => {
    const id = crypto.randomUUID();
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 3600);
  },
  removeToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
  triggerTouchEffect: (effect) => {
    set({ activeTouchEffect: effect });
    setTimeout(() => {
      set({ activeTouchEffect: null });
    }, 3200);
  },
  clearTouchEffect: () => set({ activeTouchEffect: null }),
}));
