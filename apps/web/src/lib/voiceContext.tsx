import React, { createContext, useContext, useState, useEffect } from 'react';
import { voiceStore, type VoiceConnectionState, type VoiceParticipant } from './voiceStore';
import { useAuth } from './auth';

export interface VoiceContextValue {
  state: VoiceConnectionState;
  isInCall: boolean;
  activeChannelSlug: string | null;
  activeChannelName: string | null;
  isMuted: boolean;
  isDeafened: boolean;
  isPushToTalk: boolean;
  isFullModalOpen: boolean;
  isAudioPlaybackBlocked: boolean;
  failureReason: string | null;
  participants: VoiceParticipant[];
  joinChannel: (slug: string, name: string) => Promise<{ ok: boolean; error?: string }>;
  leaveChannel: () => void;
  toggleMute: () => void;
  toggleDeafen: () => void;
  unlockAudio: () => void;
  setPushToTalk: (val: boolean) => void;
  setFullModalOpen: (open: boolean) => void;
}

const VoiceContext = createContext<VoiceContextValue | null>(null);

export const VoiceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [storeState, setStoreState] = useState(() => ({
    state: voiceStore.state,
    isInCall: voiceStore.state === 'connected' || voiceStore.state === 'reconnecting',
    activeChannelSlug: voiceStore.activeChannelSlug,
    activeChannelName: voiceStore.activeChannelName,
    isMuted: voiceStore.isMuted,
    isDeafened: voiceStore.isDeafened,
    isPushToTalk: voiceStore.isPushToTalk,
    isFullModalOpen: voiceStore.isFullModalOpen,
    isAudioPlaybackBlocked: voiceStore.isAudioPlaybackBlocked,
    failureReason: voiceStore.failureReason,
    participants: voiceStore.participants,
  }));

  // Subscribe to singleton store changes
  useEffect(() => {
    const unsubscribe = voiceStore.subscribe((s) => {
      setStoreState({
        state: s.state,
        isInCall: s.state === 'connected' || s.state === 'reconnecting',
        activeChannelSlug: s.activeChannelSlug,
        activeChannelName: s.activeChannelName,
        isMuted: s.isMuted,
        isDeafened: s.isDeafened,
        isPushToTalk: s.isPushToTalk,
        isFullModalOpen: s.isFullModalOpen,
        isAudioPlaybackBlocked: s.isAudioPlaybackBlocked,
        failureReason: s.failureReason,
        participants: s.participants,
      });
    });

    // Check server session on initial load and resume if connected
    if (isAuthenticated) {
      voiceStore.checkAndResume();
    }

    return () => {
      unsubscribe();
    };
  }, [isAuthenticated]);

  const value: VoiceContextValue = {
    ...storeState,
    joinChannel: (slug, name) => voiceStore.join(slug, name),
    leaveChannel: () => voiceStore.leave(),
    toggleMute: () => voiceStore.toggleMute(),
    toggleDeafen: () => voiceStore.toggleDeafen(),
    unlockAudio: () => voiceStore.unlockAudio(),
    setPushToTalk: (val) => {
      voiceStore.isPushToTalk = val;
    },
    setFullModalOpen: (open) => {
      voiceStore.isFullModalOpen = open;
    },
  };

  return <VoiceContext.Provider value={value}>{children}</VoiceContext.Provider>;
};

export function useVoice(): VoiceContextValue {
  const context = useContext(VoiceContext);
  if (!context) {
    throw new Error('useVoice must be used within a VoiceProvider');
  }
  return context;
}
