import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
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
  createdAt: number;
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
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const hoveredIdRef = useRef<string | null>(null);

  const dismiss = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const scheduleDismiss = useCallback(
    (id: string, durationMs: number) => {
      if (durationMs <= 0) return;
      const timer = setTimeout(() => {
        if (hoveredIdRef.current !== id) {
          dismiss(id);
        }
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    [dismiss],
  );

  const show = useCallback(
    ({ title, description, type = 'info', duration }: ToastOptions) => {
      const id = Math.random().toString(36).substring(2, 9);
      // Explicit timer contract: success & info: 4000ms, warning: 6000ms, danger/error: 0 (persistent until dismissed)
      const resolvedDuration =
        duration !== undefined
          ? duration
          : type === 'success' || type === 'info'
            ? 4000
            : type === 'warning'
              ? 6000
              : 0; // danger/error stays until user closes

      const newToast: ToastItem = {
        id,
        title,
        description,
        type,
        duration: resolvedDuration,
        createdAt: Date.now(),
      };

      setToasts((prev) => [newToast, ...prev].slice(0, 4)); // max 4 toasts

      if (resolvedDuration > 0) {
        scheduleDismiss(id, resolvedDuration);
      }
    },
    [scheduleDismiss],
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
      {/* Toast container */}
      <div
        aria-live="polite"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 w-full max-w-sm px-4 pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onMouseEnter={() => {
                hoveredIdRef.current = toast.id;
              }}
              onMouseLeave={() => {
                hoveredIdRef.current = null;
                if (toast.duration && toast.duration > 0) {
                  scheduleDismiss(toast.id, 2000);
                }
              }}
              className={cn(
                'pointer-events-auto w-full glass-elevation-3 rounded-xl p-3.5 flex items-start gap-3 border shadow-2xl bg-[#121218]/95 backdrop-blur-xl',
                toast.type === 'success' && 'border-[#30D158]/30',
                toast.type === 'danger' && 'border-[#E5202F]/30',
                toast.type === 'warning' && 'border-[#FFD60A]/30',
                toast.type === 'info' && 'border-[#5E9EFF]/30',
              )}
              role={toast.type === 'danger' ? 'alert' : 'status'}
              aria-live={toast.type === 'danger' ? 'assertive' : 'polite'}
            >
              <div className="shrink-0 mt-0.5">
                {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 text-[#30D158]" />}
                {toast.type === 'danger' && <AlertCircle className="w-5 h-5 text-[#FF5A66]" />}
                {toast.type === 'warning' && <AlertTriangle className="w-5 h-5 text-[#FFD60A]" />}
                {toast.type === 'info' && <Info className="w-5 h-5 text-[#5E9EFF]" />}
              </div>

              <div className="flex-1 text-left min-w-0">
                <p className="text-xs font-semibold text-white font-sans truncate">{toast.title}</p>
                {toast.description && (
                  <p className="text-[11px] text-[#8E8E9A] font-sans mt-0.5 leading-relaxed">
                    {toast.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="shrink-0 text-[#8E8E9A] hover:text-white transition-colors p-1 -mr-1 -mt-1 cursor-pointer"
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

export const useToast = (): ToastContextValue => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
};
