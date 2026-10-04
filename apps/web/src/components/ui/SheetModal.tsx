import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from './Glass';

export interface SheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  initialFocusRef?: React.RefObject<HTMLElement>;
}

/**
 * Robust, Focus-Preserving Sheet / Dialog.
 *
 * Focus Protection Invariants:
 * 1. Focuses the first input or initialFocusRef ONCE upon opening.
 * 2. Close button (X) is placed LAST in the DOM tree (styled top-right via CSS),
 *    preventing querySelector('button, input') from ever selecting the close button first.
 * 3. Never re-focuses or steals focus during re-renders or typing state changes.
 */
export const SheetModal: React.FC<SheetModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  className,
  initialFocusRef,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const hasFocusedInitialRef = useRef(false);

  // Body scroll lock & One-time Initial Focus on Open
  useEffect(() => {
    if (!isOpen) {
      hasFocusedInitialRef.current = false;
      return;
    }

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // One-time focus on open (prioritize input/textarea over buttons)
    if (!hasFocusedInitialRef.current) {
      setTimeout(() => {
        if (initialFocusRef?.current) {
          initialFocusRef.current.focus();
        } else if (modalRef.current) {
          const formControl = modalRef.current.querySelector<HTMLElement>(
            'input:not([type="hidden"]), textarea, select',
          );
          if (formControl) {
            formControl.focus();
          }
        }
        hasFocusedInitialRef.current = true;
      }, 50);
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      // Tab trap
      if (e.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;

        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;

        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, initialFocusRef]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Modal Dialog'}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 select-none font-sans"
        >
          {/* Backdrop overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
          />

          {/* Modal Container */}
          <motion.div
            ref={modalRef}
            initial={{ y: '100%', opacity: 0.5, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: '100%', opacity: 0, scale: 0.98 }}
            transition={{
              type: 'spring',
              damping: 34,
              stiffness: 420,
              mass: 0.8,
            }}
            className={cn(
              'relative z-10 w-full max-w-lg overflow-hidden',
              'bg-[#12121A]/98 backdrop-blur-2xl border border-white/10 text-[#ECECF1]',
              'rounded-t-3xl sm:rounded-3xl',
              'max-h-[90dvh] flex flex-col',
              'pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-6',
              'shadow-[0_24px_64px_rgba(0,0,0,0.8),0_0_32px_rgba(229,32,47,0.1)]',
              className,
            )}
          >
            {/* Header with Title */}
            {(title || description) && (
              <div className="flex items-start justify-between px-6 pt-5 pb-3 border-b border-white/[0.08] select-none">
                <div className="pr-10">
                  {title && (
                    <h3 className="text-base sm:text-lg font-bold text-white tracking-tight font-sans">
                      {title}
                    </h3>
                  )}
                  {description && (
                    <p className="text-xs text-[#8E8E9A] mt-0.5 leading-relaxed font-sans">{description}</p>
                  )}
                </div>
              </div>
            )}

            {/* Scrollable Content Form Area */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 overscroll-contain select-text font-sans custom-thin-scrollbar">
              {children}
            </div>

            {/* Footer Actions */}
            {footer && (
              <div className="px-6 py-3.5 bg-white/[0.02] border-t border-white/[0.08] flex items-center justify-end gap-2.5 font-sans">
                {footer}
              </div>
            )}

            {/* Close (X) button positioned at top right via absolute layout and placed LAST in DOM */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="absolute top-4 right-4 z-20 min-w-10 min-h-10 p-2 rounded-xl text-[#8E8E9A] hover:text-white hover:bg-white/10 transition-colors flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5202F] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
