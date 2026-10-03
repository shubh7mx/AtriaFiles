import React, { useRef, useState } from 'react';

export interface GlowCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  intensity?: 'high' | 'medium' | 'low';
  interactive?: boolean;
  className?: string;
  as?: React.ElementType;
}

export const GlowCard: React.FC<GlowCardProps> = ({
  children,
  intensity = 'medium',
  interactive = false,
  className = '',
  as: Component = 'div',
  ...props
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive || intensity === 'low') return;
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      setMousePos({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    }
  };

  const handleMouseLeave = () => {
    setMousePos(null);
  };

  const intensityClasses = {
    high: 'border-white/10 shadow-[0_20px_40px_-20px_rgba(229,32,47,0.35)]',
    medium: 'border-white/10 shadow-[0_12px_28px_-12px_rgba(229,32,47,0.18)]',
    low: 'border-white/5 shadow-sm',
  };

  const interactiveClasses = interactive
    ? 'cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E5202F]/40 active:scale-[0.98]'
    : '';

  return (
    <Component
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative rounded-2xl bg-[#0D0D14]/80 backdrop-blur-sm border ${intensityClasses[intensity]} ${interactiveClasses} overflow-hidden ${className}`}
      {...props}
    >
      {/* 1. Gradient Hairline Border / Top Inner Highlight */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent"
        aria-hidden="true"
      />

      {/* 2. Desktop Fine-Pointer Spotlight */}
      {interactive && mousePos && intensity !== 'low' && (
        <div
          className="pointer-events-none absolute -inset-px opacity-75 transition-opacity duration-300"
          style={{
            background: `radial-gradient(400px circle at ${mousePos.x}px ${mousePos.y}px, rgba(229, 32, 47, 0.12), transparent 70%)`,
          }}
          aria-hidden="true"
        />
      )}

      {/* 3. Content Body */}
      <div className="relative z-10">{children}</div>
    </Component>
  );
};
