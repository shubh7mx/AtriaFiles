import React, { useState } from 'react';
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
import { SheetModal } from '../ui/SheetModal';
import { ProfileCard } from './ProfileCard';

export interface UserLinkProps {
  handle: string;
  children?: React.ReactNode;
  showHoverCard?: boolean;
  className?: string;
}

/**
 * Universal UserLink with rock-solid Floating UI Hover Intent & Safe Polygon:
 * - Desktop: Opens hover card with 200ms open delay, 250ms close delay, and safe polygon path.
 * - Mobile / Touch / Click: Opens slide-up ProfileSheet drawer.
 */
export const UserLink: React.FC<UserLinkProps> = ({
  handle,
  children,
  showHoverCard = true,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const cleanHandle = handle.replace(/^@/, '');

  const { refs, floatingStyles, context } = useFloating({
    open: isOpen,
    onOpenChange: (open) => {
      if (showHoverCard) {
        setIsOpen(open);
      }
    },
    middleware: [
      offset(8),
      flip({ fallbackAxisSideDirection: 'start', padding: 8 }),
      shift({ padding: 8 }),
    ],
    whileElementsMounted: autoUpdate,
  });

  const hover = useHover(context, {
    handleClose: safePolygon({
      buffer: 4,
      requireIntent: true,
    }),
    delay: {
      open: 200,
      close: 250,
    },
    enabled: showHoverCard,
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

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsOpen(false);
    setIsSheetOpen(true);
  };

  return (
    <>
      <span
        ref={refs.setReference}
        {...getReferenceProps()}
        onClick={handleClick}
        className={`inline-flex items-center gap-1 font-sans font-medium text-inherit hover:text-[#FF5A66] transition-colors cursor-pointer text-left ${className}`}
        role="button"
        tabIndex={0}
      >
        {children || `@${cleanHandle}`}
      </span>

      {/* Floating UI Safe-Polygon Hover Card Popover */}
      {showHoverCard && isOpen && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            {...getFloatingProps()}
            className="z-50 w-72 sm:w-80 p-4 rounded-2xl bg-[#0D0D14]/98 border border-white/20 shadow-[0_16px_40px_rgba(0,0,0,0.9),0_0_24px_rgba(229,32,47,0.25)] backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-150"
          >
            <ProfileCard handle={cleanHandle} onClose={() => setIsOpen(false)} />
          </div>
        </FloatingPortal>
      )}

      {/* Mobile & Click Sheet Drawer */}
      <SheetModal
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        title={`@${cleanHandle}`}
      >
        <div className="p-2 sm:p-4">
          <ProfileCard
            handle={cleanHandle}
            onClose={() => setIsSheetOpen(false)}
            isSheet={true}
          />
        </div>
      </SheetModal>
    </>
  );
};
