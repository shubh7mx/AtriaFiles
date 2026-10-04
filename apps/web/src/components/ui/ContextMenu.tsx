import React, { useEffect, useRef } from 'react';

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

export interface ContextMenuProps {
  isOpen: boolean;
  position: { x: number; y: number };
  onClose: () => void;
  items: ContextMenuItem[];
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  isOpen,
  position,
  onClose,
  items,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDownOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const handleScroll = () => {
      onClose();
    };

    window.addEventListener('mousedown', handlePointerDownOutside);
    window.addEventListener('touchstart', handlePointerDownOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('mousedown', handlePointerDownOutside);
      window.removeEventListener('touchstart', handlePointerDownOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [isOpen, onClose]);

  if (!isOpen || items.length === 0) return null;

  // Clamp within viewport
  const menuWidth = 210;
  const menuHeight = items.length * 40 + 16;
  const clampedX = typeof window !== 'undefined'
    ? Math.max(10, Math.min(position.x, window.innerWidth - menuWidth - 10))
    : position.x;
  const clampedY = typeof window !== 'undefined'
    ? Math.max(10, Math.min(position.y, window.innerHeight - menuHeight - 10))
    : position.y;

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{
        position: 'fixed',
        left: `${clampedX}px`,
        top: `${clampedY}px`,
      }}
      className="z-50 w-[210px] p-1.5 rounded-2xl bg-[#0D0D14]/98 border border-white/15 shadow-[0_16px_40px_rgba(0,0,0,0.6)] backdrop-blur-2xl select-none animate-in zoom-in-95 duration-100 space-y-0.5"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            role="menuitem"
            type="button"
            disabled={item.disabled}
            onClick={() => {
              item.onClick();
              onClose();
            }}
            className={`w-full min-h-[36px] px-3 py-2 rounded-xl text-xs font-semibold font-sans flex items-center gap-2.5 transition-all cursor-pointer ${
              item.danger
                ? 'text-[#FF5A66] hover:bg-[#FF3B47]/15 hover:text-white'
                : 'text-white/90 hover:bg-white/[0.08] hover:text-white'
            } ${item.disabled ? 'opacity-40 cursor-not-allowed' : 'active:scale-[0.98]'}`}
          >
            {Icon && (
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${
                  item.danger ? 'text-[#FF5A66]' : 'text-[#8E8E9A]'
                }`}
              />
            )}
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
};
