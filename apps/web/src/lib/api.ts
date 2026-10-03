import { useQuery } from '@tanstack/react-query';
import { healthResponseSchema, makeSampleHandle, type HealthResponse } from '@atrifiles/shared';

// Uses relative `/api/health` so Vite dev proxy handles it locally without CORS.
async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error(`Health check failed with HTTP ${res.status}`);
  }
  const json = await res.json();
  // Validates with the shared Zod schema — proves workspace linking + type safety.
  return healthResponseSchema.parse(json);
}

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    refetchInterval: 10_000,
  });
}

// Generates a sample handle using @atrifiles/shared to prove workspace linking.
export function useSampleHandle() {
  return makeSampleHandle({ seed: 42 });
}