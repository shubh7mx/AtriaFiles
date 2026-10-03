import React from 'react';

export interface AmbientBackgroundProps {
  intensity?: 'high' | 'medium' | 'low';
  className?: string;
}

export const AmbientBackground: React.FC<AmbientBackgroundProps> = ({
  intensity = 'medium',
  className = '',
}) => {
  return (
    <div
      className={`pointer-events-none fixed inset-0 overflow-hidden z-0 select-none ${className}`}
      aria-hidden="true"
    >
      {/* 1. Top Core Halo */}
      {intensity === 'high' && (
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-[100vw] max-w-[1400px] h-[620px] animate-[heroHaloBreathe_8s_ease-in-out_infinite_alternate]"
          style={{
            background:
              'radial-gradient(circle at 50% 10%, rgba(229, 32, 47, 0.16) 0%, rgba(163, 0, 26, 0.05) 50%, transparent 80%)',
          }}
        />
      )}

      {intensity === 'medium' && (
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-[100vw] max-w-[1200px] h-[480px]"
          style={{
            background:
              'radial-gradient(circle at 50% 0%, rgba(229, 32, 47, 0.08) 0%, rgba(163, 0, 26, 0.02) 60%, transparent 80%)',
          }}
        />
      )}

      {intensity === 'low' && (
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-[100vw] max-w-[1000px] h-[300px]"
          style={{
            background:
              'radial-gradient(circle at 50% 0%, rgba(229, 32, 47, 0.04) 0%, transparent 70%)',
          }}
        />
      )}

      {/* 2. Soft Deep-Red Edge Haze */}
      {intensity !== 'low' && (
        <div
          className="absolute top-[20%] right-[-10%] w-[500px] h-[500px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(229, 32, 47, 0.06) 0%, transparent 70%)',
          }}
        />
      )}

      {/* 3. Static Subtle Film Grain Texture */}
      <div
        className="absolute inset-0 opacity-[0.035] mix-blend-screen"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
        }}
      />
    </div>
  );
};
