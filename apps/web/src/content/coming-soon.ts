export interface ComingSoonFeature {
  id: string;
  label: string;
  tooltip: string;
}

export const COMING_SOON_REGISTRY: Record<string, ComingSoonFeature> = {
  dm_voice_calls: {
    id: 'dm_voice_calls',
    label: 'Voice calls (coming soon)',
    tooltip: 'Voice calls are coming soon',
  },
  voice_teaser: {
    id: 'voice_teaser',
    label: 'Voice rooms are coming soon',
    tooltip: 'Voice rooms are coming soon',
  },
};
