import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { Room, RoomEvent } from 'livekit-client';

export interface VoiceContextValue {
  isInCall: boolean;
  activeChannelSlug: string | null;
  activeChannelName: string | null;
  isMuted: boolean;
  isPushToTalk: boolean;
  isSpeaking: boolean;
  participants: Array<{
    identity: string;
    handle: string;
    avatarConfig?: any;
    role: string;
    isSpeaking: boolean;
    isMuted: boolean;
    isLocal: boolean;
  }>;
  joinChannel: (slug: string, name: string) => Promise<{ ok: boolean; error?: string }>;
  leaveChannel: () => void;
  toggleMute: () => void;
  setPushToTalk: (val: boolean) => void;
}

const VoiceContext = createContext<VoiceContextValue | null>(null);

export const VoiceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isInCall, setIsInCall] = useState(false);
  const [activeChannelSlug, setActiveChannelSlug] = useState<string | null>(null);
  const [activeChannelName, setActiveChannelName] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [isPushToTalk, setPushToTalk] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [participants, setParticipants] = useState<VoiceContextValue['participants']>([]);

  const roomRef = useRef<Room | null>(null);

  const leaveChannel = () => {
    if (roomRef.current) {
      roomRef.current.disconnect();
      roomRef.current = null;
    }
    setIsInCall(false);
    setActiveChannelSlug(null);
    setActiveChannelName(null);
    setParticipants([]);
    setIsSpeaking(false);
  };

  const joinChannel = async (slug: string, name: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/voice/channels/${slug}/join`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        return { ok: false, error: data.error || 'Failed to join voice channel' };
      }

      // Disconnect any existing room
      if (roomRef.current) {
        roomRef.current.disconnect();
      }

      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
        audioCaptureDefaults: {
          autoGainControl: true,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      roomRef.current = room;

      room.on(RoomEvent.Connected, () => {
        setIsInCall(true);
        setActiveChannelSlug(slug);
        setActiveChannelName(name);
      });

      room.on(RoomEvent.Disconnected, () => {
        leaveChannel();
      });

      // Connect to LiveKit server
      await room.connect(data.serverUrl || 'ws://localhost:7880', data.token);

      // Start with mic muted
      await room.localParticipant.setMicrophoneEnabled(false);
      setIsMuted(true);

      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Voice connection failed' };
    }
  };

  const toggleMute = async () => {
    if (!roomRef.current) return;
    const newMute = !isMuted;
    await roomRef.current.localParticipant.setMicrophoneEnabled(!newMute);
    setIsMuted(newMute);
  };

  // Keyboard shortcut for Push-to-Talk (Space bar)
  useEffect(() => {
    if (!isInCall || !isPushToTalk) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && e.target === document.body) {
        e.preventDefault();
        roomRef.current?.localParticipant.setMicrophoneEnabled(true);
        setIsMuted(false);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        roomRef.current?.localParticipant.setMicrophoneEnabled(false);
        setIsMuted(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isInCall, isPushToTalk]);

  const value: VoiceContextValue = {
    isInCall,
    activeChannelSlug,
    activeChannelName,
    isMuted,
    isPushToTalk,
    isSpeaking,
    participants,
    joinChannel,
    leaveChannel,
    toggleMute,
    setPushToTalk,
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
