import React, { useState, useRef } from 'react';
import { SheetModal } from '../ui/SheetModal';
import { ProfileCard } from './ProfileCard';

export interface UserLinkProps {
  handle: string;
  children?: React.ReactNode;
  showHoverCard?: boolean;
  className?: string;
}

/**
 * Universal UserLink with responsive avatar hover card & mobile profile sheet:
 * - Desktop: Opens glass hover card on hover / focus.
 * - Mobile / Touch: Tapping opens clean slide-up profile sheet.
 */
export const UserLink: React.FC<UserLinkProps> = ({
  handle,
  children,
  showHoverCard = true,
  className = '',
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const hoverTimerRef = useRef<number | null>(null);

  const cleanHandle = handle.replace(/^@/, '');

  const handleMouseEnter = () => {
    if (!showHoverCard) return;
    hoverTimerRef.current = window.setTimeout(() => {
      setIsHovered(true);
    }, 200);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
    }
    setIsHovered(false);
  };

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsSheetOpen(true);
  };

  return (
    <>
      <div
        className="relative inline-flex items-center"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <button
          type="button"
          onClick={handleClick}
          className={`inline-flex items-center gap-1 font-mono font-medium text-inherit hover:text-[#FF5A66] transition-colors cursor-pointer text-left ${className}`}
        >
          {children || `@${cleanHandle}`}
        </button>

        {/* Desktop Smooth Hover Card Popover */}
        {showHoverCard && isHovered && (
          <div
            className="absolute bottom-full left-0 mb-2 z-50 w-72 sm:w-80 p-4 rounded-2xl bg-[#0D0D14]/98 border border-white/20 shadow-[0_16px_40px_rgba(0,0,0,0.9),0_0_24px_rgba(229,32,47,0.2)] backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-150"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            <ProfileCard handle={cleanHandle} onClose={() => setIsHovered(false)} />
          </div>
        )}
      </div>

      {/* Mobile Slide-Up Sheet Modal */}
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
