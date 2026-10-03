import React, { useRef, useState, useCallback, useEffect } from 'react';
import { motion, useMotionValue, useSpring, type HTMLMotionProps } from 'framer-motion';
import { cn } from '../../lib/utils';

export { cn };

export type GlassElevation = 1 | 2 | 3;

export interface GlassProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  elevation?: GlassElevation;
  interactive?: boolean;
  tiltMax?: number;
  className?: string;
  children?: React.ReactNode;
  as?: keyof React.JSX.IntrinsicElements;
}

/**
 * Underground Sharp Dark Glass component:
 * - Elevation 1: #12121A / 4% white, 1px border, 8px/12px radius
 * - Elevation 2: #121218 / 6% white, 1px border, 12px radius
 * - Elevation 3: #1A1A26 / 8% white, 1px border, 20px radius
 * - Subtle crimson edge glow on hover
 */
export const Glass = React.forwardRef<HTMLDivElement, GlassProps>(
  (
    {
      elevation = 1,
      interactive = false,
      tiltMax = 3,
      className,
      children,
      style,
      ...motionProps
    },
    forwardedRef,
  ) => {
    const internalRef = useRef<HTMLDivElement>(null);
    const elementRef = (forwardedRef as React.RefObject<HTMLDivElement | null>) || internalRef;

    const [isFinePointer, setIsFinePointer] = useState(false);
    const [isLite, setIsLite] = useState(false);

    // Spring physics for subtle 3D tilt
    const xRotate = useMotionValue(0);
    const yRotate = useMotionValue(0);

    const springConfig = { stiffness: 450, damping: 30, mass: 0.4 };
    const springX = useSpring(xRotate, springConfig);
    const springY = useSpring(yRotate, springConfig);

    useEffect(() => {
      if (typeof window === 'undefined') return;

      const media = window.matchMedia('(hover: hover) and (pointer: fine)');
      setIsFinePointer(media.matches);

      const handleMediaChange = (e: MediaQueryListEvent) => setIsFinePointer(e.matches);
      media.addEventListener('change', handleMediaChange);

      const checkLite = () => {
        setIsLite(
          document.documentElement.getAttribute('data-perf') === 'lite' ||
            document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        );
      };

      checkLite();
      const observer = new MutationObserver(checkLite);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-perf', 'data-reduced-motion'],
      });

      return () => {
        media.removeEventListener('change', handleMediaChange);
        observer.disconnect();
      };
    }, []);

    const handlePointerMove = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (!interactive || !isFinePointer || isLite) return;
        const rect = elementRef.current?.getBoundingClientRect();
        if (!rect) return;

        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        elementRef.current?.style.setProperty('--mx', `${x}px`);
        elementRef.current?.style.setProperty('--my', `${y}px`);

        const xNorm = (x / rect.width - 0.5) * 2;
        const yNorm = (y / rect.height - 0.5) * 2;

        xRotate.set(-yNorm * tiltMax);
        yRotate.set(xNorm * tiltMax);
      },
      [interactive, isFinePointer, isLite, tiltMax, xRotate, yRotate, elementRef],
    );

    const handlePointerLeave = useCallback(() => {
      if (!interactive || !isFinePointer || isLite) return;
      xRotate.set(0);
      yRotate.set(0);
      elementRef.current?.style.removeProperty('--mx');
      elementRef.current?.style.removeProperty('--my');
    }, [interactive, isFinePointer, isLite, xRotate, yRotate, elementRef]);

    const elevationClasses = {
      1: 'glass-elevation-1',
      2: 'glass-elevation-2',
      3: 'glass-elevation-3',
    }[elevation];

    return (
      <motion.div
        ref={elementRef as any}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          perspective: 1000,
          rotateX: interactive && isFinePointer && !isLite ? springX : 0,
          rotateY: interactive && isFinePointer && !isLite ? springY : 0,
          transformStyle: 'preserve-3d',
          ...style,
        }}
        whileTap={interactive && !isLite ? { scale: 0.985 } : undefined}
        transition={{ duration: 0.12 }}
        className={cn(
          'relative text-[#ECECF1] transition-all duration-150',
          elevationClasses,
          interactive &&
            'cursor-pointer hover:border-white/20 hover:shadow-[0_4px_24px_rgba(229,32,47,0.08)]',
          className,
        )}
        {...motionProps}
      >
        {children}
      </motion.div>
    );
  },
);

Glass.displayName = 'Glass';
