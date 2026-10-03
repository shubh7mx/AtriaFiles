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
 * Universal UserLink:
 * - Desktop: Opens HoverCard on 400ms hover/focus; clicking opens ProfileSheet.
 * - Mobile: Tapping opens ProfileSheet.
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
    }, 400);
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

    // On mobile / tablet or explicit click, open ProfileSheet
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
          className={`inline-flex items-center gap-1.5 font-mono font-medium text-inherit hover:text-[#E5202F] transition-colors cursor-pointer text-left ${className}`}
        >
          {children || `@${cleanHandle}`}
        </button>

        {/* Desktop 400ms Hover Card */}
        {showHoverCard && isHovered && (
          <div
            className="absolute bottom-full left-0 mb-2 z-50 w-80 p-4 rounded-2xl bg-[#0D0D14]/95 border border-white/20 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            <ProfileCard handle={cleanHandle} onClose={() => setIsHovered(false)} />
          </div>
        )}
      </div>

      {/* Mobile Bottom Sheet Modal */}
      <SheetModal
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        title={`Profile @${cleanHandle}`}
      >
        <div className="p-4">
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
