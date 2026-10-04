import React, { createContext, useContext } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { type MeResponse, meResponseSchema } from '@atrifiles/shared';

export interface UserSession {
  handle: string;
  avatarSeed?: number | null;
  avatarConfig?: any;
  role: 'member' | 'mod' | 'admin';
  rulesAccepted: boolean;
  canRerollHandle: boolean;
  createdAt: string;
}

interface AuthContextValue {
  user: UserSession | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  refetchUser: () => Promise<void>;
  requestOtp: (email: string) => Promise<{ ok: boolean; message?: string; error?: string; retryAfter?: number }>;
  verifyOtp: (
    email: string,
    code: string,
  ) => Promise<{
    ok: boolean;
    user?: UserSession;
    isFirstLogin?: boolean;
    error?: string;
    remainingAttempts?: number;
    retryAfter?: number;
  }>;
  rerollHandle: () => Promise<{ ok: boolean; handle?: string; avatarSeed?: number; error?: string }>;
  acceptRules: () => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchMe(): Promise<MeResponse> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('/api/me', {
      credentials: 'include',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (!res.ok) {
      return { authenticated: false, user: null };
    }
    const json = await res.json();
    return meResponseSchema.parse(json);
  } catch {
    return { authenticated: false, user: null };
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: fetchMe,
    staleTime: 5 * 60 * 1000, // 5 minutes cache
    gcTime: 24 * 60 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: true,
  });

  const requestOtpMutation = useMutation({
    mutationFn: async (email: string) => {
      try {
        const res = await fetch('/api/auth/request-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          return await res.json();
        }
        return {
          ok: false,
          error: res.ok ? 'Unexpected response format' : `Server error (${res.status})`,
        };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Network request failed' };
      }
    },
  });

  const verifyOtpMutation = useMutation({
    mutationFn: async ({ email, code }: { email: string; code: string }) => {
      try {
        const res = await fetch('/api/auth/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email, code }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (res.ok && data.user) {
            // Eagerly update auth cache so router immediately registers authenticated user
            queryClient.setQueryData(['auth', 'me'], {
              authenticated: true,
              user: data.user,
            });
            await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
          }
          return data;
        }
        return {
          ok: false,
          error: res.ok ? 'Unexpected response format' : `Server error (${res.status})`,
        };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Network request failed' };
      }
    },
  });

  const rerollHandleMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/me/reroll-handle', {
        method: 'POST',
        credentials: 'include',
      });
      const json = await res.json();
      if (res.ok) {
        await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      }
      return json;
    },
  });

  const acceptRulesMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/me/accept-rules', {
        method: 'POST',
        credentials: 'include',
      });
      const json = await res.json();
      if (res.ok) {
        // Eagerly update rulesAccepted flag in cache
        queryClient.setQueryData(['auth', 'me'], (prev: any) => {
          if (!prev?.user) return prev;
          return {
            ...prev,
            user: { ...prev.user, rulesAccepted: true },
          };
        });
        await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      }
      return json;
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
      queryClient.setQueryData(['auth', 'me'], { authenticated: false, user: null });
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });

  const value: AuthContextValue = {
    user: data?.authenticated ? (data.user as UserSession) : null,
    isAuthenticated: Boolean(data?.authenticated),
    isLoading,
    refetchUser: async () => {
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
    requestOtp: (email) => requestOtpMutation.mutateAsync(email),
    verifyOtp: (email, code) => verifyOtpMutation.mutateAsync({ email, code }),
    rerollHandle: () => rerollHandleMutation.mutateAsync(),
    acceptRules: () => acceptRulesMutation.mutateAsync(),
    logout: () => logoutMutation.mutateAsync(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
