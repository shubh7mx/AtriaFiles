import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  ShieldCheck,
  ExternalLink,
  Settings,
} from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { Badge } from '../ui';
import {
  useFloating,
  autoUpdate,
  offset,
  flip,
  shift,
  useHover,
  useFocus,
  useDismiss,
  useRole,
  useInteractions,
  safePolygon,
  FloatingPortal,
} from '@floating-ui/react';

export const PrivacyShield: React.FC = () => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

  const { refs, floatingStyles, context } = useFloating({
    open: isOpen,
    onOpenChange: setIsOpen,
    middleware: [offset(8), flip({ padding: 8 }), shift({ padding: 8 })],
    whileElementsMounted: autoUpdate,
  });

  const hover = useHover(context, {
    handleClose: safePolygon({ buffer: 4, requireIntent: true }),
    delay: { open: 150, close: 200 },
  });
  const focus = useFocus(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: 'dialog' });

  const { getReferenceProps, getFloatingProps } = useInteractions([
    hover,
    focus,
    dismiss,
    role,
  ]);

  if (!user) return null;

  // Check if current settings reduce anonymity (e.g. cohort tag shown)
  const isCohortTagOn = Boolean((user as any).showCohortTag);
  const hasAmberWarning = isCohortTagOn;

  return (
    <>
      <button
        ref={refs.setReference}
        {...getReferenceProps()}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Open Privacy Shield"
        className="p-1.5 rounded-lg text-[#8E8E9A] hover:text-white hover:bg-white/10 transition-colors relative cursor-pointer"
      >
        <Shield className="w-4 h-4 text-[#8E8E9A] hover:text-white" />
        {hasAmberWarning && (
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#FFD60A] ring-2 ring-[#07070A]" />
        )}
      </button>

      {isOpen && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            {...getFloatingProps()}
            className="z-50 w-72 sm:w-80 p-4 rounded-2xl bg-[#0D0D14]/98 border border-white/20 shadow-2xl backdrop-blur-2xl text-left font-sans animate-in fade-in zoom-in-95 duration-150 select-none"
          >
            {/* Header: Shield Status */}
            <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="p-1 rounded-lg bg-[#30D158]/15 text-[#30D158]">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-white block font-sans">
                    Privacy Shield Active
                  </span>
                  <span className="text-[10px] text-[#8E8E9A] block font-sans">
                    Posting as @{user.handle}
                  </span>
                </div>
              </div>

              <Badge variant={hasAmberWarning ? 'warning' : 'accent'} size="sm">
                {hasAmberWarning ? 'Standard' : 'High'}
              </Badge>
            </div>

            {/* Current Settings Summary */}
            <div className="py-2.5 space-y-1.5 text-xs text-[#ECECF1] font-sans">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#8E8E9A]">Real name &amp; email:</span>
                <span className="text-[#30D158] font-semibold">Not stored</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#8E8E9A]">Cohort &amp; branch tag:</span>
                <span className={isCohortTagOn ? 'text-[#FFD60A] font-semibold' : 'text-[#8E8E9A]'}>
                  {isCohortTagOn ? 'Visible' : 'Hidden'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#8E8E9A]">Voice channels:</span>
                <span className="text-[#30D158] font-semibold">Unrecorded</span>
              </div>
            </div>

            {/* Personalized Privacy Tip */}
            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-[11px] text-[#8E8E9A] leading-relaxed">
              {isCohortTagOn ? (
                <span>
                  💡 Tip: Turning off your cohort tag in settings makes guessing your identity harder in small departments.
                </span>
              ) : (
                <span>
                  🔒 Your profile reveals only your pseudonym handle and BoringAvatar.
                </span>
              )}
            </div>

            {/* Links */}
            <div className="flex items-center justify-between pt-2.5 mt-2 border-t border-white/10 text-xs font-sans">
              <Link
                to="/privacy-center"
                onClick={() => setIsOpen(false)}
                className="text-[#FF5A66] hover:underline flex items-center gap-1 font-semibold"
              >
                <span>Privacy Center</span>
                <ExternalLink className="w-3 h-3" />
              </Link>

              <Link
                to="/settings"
                onClick={() => setIsOpen(false)}
                className="text-[#8E8E9A] hover:text-white flex items-center gap-1"
              >
                <Settings className="w-3 h-3" />
                <span>Settings</span>
              </Link>
            </div>
          </div>
        </FloatingPortal>
      )}
    </>
  );
};
