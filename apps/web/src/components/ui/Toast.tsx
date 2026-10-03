import React, { createContext, useContext, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import { cn } from './Glass';

export type ToastType = 'success' | 'danger' | 'warning' | 'info';

export interface ToastOptions {
  title: string;
  description?: string;
  type?: ToastType;
  duration?: number;
}

export interface ToastItem extends ToastOptions {
  id: string;
}

export interface ToastContextValue {
  show: (options: ToastOptions) => void;
  success: (title: string, description?: string) => void;
  danger: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    ({ title, description, type = 'info', duration = 4000 }: ToastOptions) => {
      const id = Math.random().toString(36).substring(2, 9);
      const newToast: ToastItem = { id, title, description, type, duration };

      setToasts((prev) => [newToast, ...prev].slice(0, 4)); // max 4 toasts at once

      if (duration > 0) {
        setTimeout(() => {
          dismiss(id);
        }, duration);
      }
    },
    [dismiss],
  );

  const success = useCallback(
    (title: string, description?: string) => show({ title, description, type: 'success' }),
    [show],
  );
  const danger = useCallback(
    (title: string, description?: string) => show({ title, description, type: 'danger' }),
    [show],
  );
  const error = useCallback(
    (title: string, description?: string) => show({ title, description, type: 'danger' }),
    [show],
  );
  const warning = useCallback(
    (title: string, description?: string) => show({ title, description, type: 'warning' }),
    [show],
  );
  const info = useCallback(
    (title: string, description?: string) => show({ title, description, type: 'info' }),
    [show],
  );

  return (
    <ToastContext.Provider value={{ show, success, danger, error, warning, info, dismiss }}>
      {children}
      {/* Toast container (top center on desktop, top edge on mobile) */}
      <div
        aria-live="polite"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 w-full max-w-sm px-4 pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: -16, scale: 0.96, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -10, scale: 0.96, filter: 'blur(4px)' }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className={cn(
                'pointer-events-auto w-full glass-elevation-3 rounded-xl p-3.5 flex items-start gap-3 border shadow-2xl',
                toast.type === 'success' && 'border-[#30D158]/30',
                toast.type === 'danger' && 'border-[#E5202F]/30',
                toast.type === 'warning' && 'border-[#FFD60A]/30',
                toast.type === 'info' && 'border-[#5E9EFF]/30',
              )}
            >
              <div className="shrink-0 mt-0.5">
                {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 text-[#30D158]" />}
                {toast.type === 'danger' && <AlertCircle className="w-5 h-5 text-[#FF5A66]" />}
                {toast.type === 'warning' && <AlertTriangle className="w-5 h-5 text-[#FFD60A]" />}
                {toast.type === 'info' && <Info className="w-5 h-5 text-[#5E9EFF]" />}
              </div>

              <div className="flex-1 text-left">
                <div className="text-xs sm:text-sm font-semibold text-[#ECECF1] leading-tight">
                  {toast.title}
                </div>
                {toast.description && (
                  <div className="text-xs text-[#8E8E9A] mt-0.5 leading-snug">
                    {toast.description}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss toast"
                className="text-[#8E8E9A] hover:text-white transition-colors p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}