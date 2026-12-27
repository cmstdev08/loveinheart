import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useUiStore();

  return (
    <div className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-[70] flex flex-col gap-2 pointer-events-none safe-top">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.95 }}
            className="pointer-events-auto glass-card rounded-2xl p-3.5 shadow-lg flex items-start gap-3"
          >
            <div className="mt-0.5 shrink-0">
              {toast.variant === 'error' ? (
                <AlertCircle className="h-5 w-5 text-red-500" />
              ) : toast.variant === 'love' ? (
                <Heart className="h-5 w-5 text-rose-500 fill-rose-500" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{toast.description}</p>
              )}
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-slate-400 hover:text-slate-600 p-1"
              aria-label="Đóng thông báo"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
