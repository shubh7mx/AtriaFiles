import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { evaluateCapabilities } from '../../lib/perf';

export interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Underground Blur-Fade Page Transition:
 * Fast, subtle 140ms fluid motion:
 * Enter: { opacity: 0, filter: 'blur(8px)', y: 6 } -> { opacity: 1, filter: 'blur(0px)', y: 0 }
 * Exit: { opacity: 0, filter: 'blur(6px)', y: -4 }
 * Reduced motion fallback: opacity-only 80ms fade.
 */
export const PageTransition: React.FC<PageTransitionProps & HTMLMotionProps<'div'>> = ({
  children,
  className,
  ...props
}) => {
  const caps = typeof window !== 'undefined' ? evaluateCapabilities() : { prefersReducedMotion: false, isLite: false };
  const isReduced = caps.prefersReducedMotion || caps.isLite;

  if (isReduced) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.08 }}
        className={className}
        {...props}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6, filter: 'blur(8px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: -4, filter: 'blur(6px)' }}
      transition={{
        duration: 0.14,
        ease: [0.16, 1, 0.3, 1], // Ease-out entrance
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
};
