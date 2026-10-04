import { useQuery } from '@tanstack/react-query';
import { GlassLandingPage } from '../components/landing/GlassLandingPage';
import { ClassicLandingPage } from '../components/landing/ClassicLandingPage';
import { type LaunchFeatureFlags } from '@atrifiles/shared';

export function LandingPage() {
  // Query public launch feature flags
  const { data: flagsData } = useQuery<{ ok: boolean; flags: LaunchFeatureFlags }>({
    queryKey: ['flags', 'public-landing'],
    queryFn: async () => {
      const res = await fetch('/api/flags');
      if (!res.ok) return { ok: true, flags: {} as any };
      return res.json();
    },
    staleTime: 30_000,
  });

  const flags = flagsData?.flags;
  const theme = flags?.landing_theme || 'glass';

  if (theme === 'classic') {
    return <ClassicLandingPage />;
  }

  return <GlassLandingPage flags={flags} />;
}
