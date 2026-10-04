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
      className={`pointer-events-none fixed inset-0 w-full h-full overflow-hidden z-0 select-none bg-[#07070A] ${className}`}
      aria-hidden="true"
    >
      {/* 1. Core Atmosphere Halo spanning full screen */}
      {intensity === 'high' && (
        <div
          className="absolute inset-0 w-full h-full animate-[heroHaloBreathe_8s_ease-in-out_infinite_alternate]"
          style={{
            background:
              'radial-gradient(ellipse 80% 60% at 50% 15%, rgba(229, 32, 47, 0.16) 0%, rgba(163, 0, 26, 0.05) 50%, #07070A 100%)',
          }}
        />
      )}

      {intensity === 'medium' && (
        <div
          className="absolute inset-0 w-full h-full"
          style={{
            background:
              'radial-gradient(ellipse 70% 50% at 50% 10%, rgba(229, 32, 47, 0.10) 0%, rgba(163, 0, 26, 0.03) 50%, #07070A 100%)',
          }}
        />
      )}

      {intensity === 'low' && (
        <div
          className="absolute inset-0 w-full h-full"
          style={{
            background:
              'radial-gradient(ellipse 60% 45% at 50% 10%, rgba(229, 32, 47, 0.06) 0%, rgba(163, 0, 26, 0.01) 50%, #07070A 100%)',
          }}
        />
      )}

      {/* 2. Soft Deep-Red Edge Haze */}
      {intensity !== 'low' && (
        <div
          className="absolute top-[30%] right-[-10%] w-[600px] h-[600px] rounded-full blur-3xl opacity-50 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(229, 32, 47, 0.08) 0%, transparent 70%)',
          }}
        />
      )}

      {/* 3. Global Solid Base Layer */}
      <div className="absolute inset-0 bg-[#07070A]/40" />
    </div>
  );
};
