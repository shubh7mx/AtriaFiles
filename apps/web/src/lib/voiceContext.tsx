import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  Room,
  RoomEvent,
  Track,
  type RemoteTrack,
  type RemoteParticipant,
  type Participant,
} from 'livekit-client';
import { useAuth } from './auth';
import {
  playVcConnectSound,
  playVcDisconnectSound,
  playMicMuteSound,
  playMicUnmuteSound,
} from './soundEffects';

export interface VoiceParticipant {
  identity: string;
  handle: string;
  avatarConfig?: any;
  role: string;
  isSpeaking: boolean;
  isMuted: boolean;
  isLocal: boolean;
}

export interface VoiceContextValue {
  isInCall: boolean;
  activeChannelSlug: string | null;
  activeChannelName: string | null;
  isMuted: boolean;
  isPushToTalk: boolean;
  isFullModalOpen: boolean;
  participants: VoiceParticipant[];
  joinChannel: (slug: string, name: string) => Promise<{ ok: boolean; error?: string }>;
  leaveChannel: () => void;
  toggleMute: () => void;
  setPushToTalk: (val: boolean) => void;
  setFullModalOpen: (open: boolean) => void;
}

const VoiceContext = createContext<VoiceContextValue | null>(null);

export const VoiceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [isInCall, setIsInCall] = useState(false);
  const [activeChannelSlug, setActiveChannelSlug] = useState<string | null>(null);
  const [activeChannelName, setActiveChannelName] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [isPushToTalk, setPushToTalk] = useState(false);
  const [isFullModalOpen, setFullModalOpen] = useState(false);
  const [participants, setParticipants] = useState<VoiceParticipant[]>([]);

  const roomRef = useRef<Room | null>(null);
  const attachedAudioElements = useRef<Map<string, HTMLMediaElement>>(new Map());

  // Helper to parse participant metadata
  const parseParticipant = useCallback(
    (p: Participant, isLocal: boolean, activeSpeakerIds: Set<string>): VoiceParticipant => {
      let meta: any = {};
      try {
        if (p.metadata) meta = JSON.parse(p.metadata);
      } catch {
        meta = {};
      }

      // Check if participant has an active audio publication that is unmuted
      const audioPub = Array.from(p.audioTrackPublications.values())[0];
      const isMuted = !audioPub || audioPub.isMuted;
      const isSpeaking = activeSpeakerIds.has(p.identity);

      return {
        identity: p.identity,
        handle: p.name || (isLocal ? user?.handle || 'You' : 'Classmate'),
        avatarConfig: meta.avatarConfig || (isLocal ? user?.avatarConfig : undefined),
        role: meta.role || (isLocal ? user?.role || 'member' : 'member'),
        isSpeaking,
        isMuted,
        isLocal,
      };
    },
    [user],
  );

  // Synchronize room participants list
  const syncParticipants = useCallback(
    (activeSpeakerIds: Set<string> = new Set()) => {
      const room = roomRef.current;
      if (!room) {
        setParticipants([]);
        return;
      }

      const list: VoiceParticipant[] = [];

      // Local participant
      if (room.localParticipant) {
        list.push(parseParticipant(room.localParticipant, true, activeSpeakerIds));
      }

      // Remote participants
      room.remoteParticipants.forEach((rp: RemoteParticipant) => {
        list.push(parseParticipant(rp, false, activeSpeakerIds));
      });

      setParticipants(list);
    },
    [parseParticipant],
  );

  const leaveChannel = useCallback(() => {
    // Detach and clean up all audio elements
    attachedAudioElements.current.forEach((el) => {
      el.pause();
      el.srcObject = null;
      el.remove();
    });
    attachedAudioElements.current.clear();

    if (activeChannelSlug) {
      try {
        fetch(`/api/voice/channels/${activeChannelSlug}/leave`, {
          method: 'POST',
          credentials: 'include',
        }).catch(() => {});
      } catch {
        // Ignore network error on leave
      }
    }

    if (roomRef.current) {
      roomRef.current.disconnect();
      roomRef.current = null;
      playVcDisconnectSound();
    }

    try {
      sessionStorage.removeItem('atria_active_vc_slug');
      sessionStorage.removeItem('atria_active_vc_name');
    } catch {
      // Ignore sessionStorage error
    }

    setIsInCall(false);
    setActiveChannelSlug(null);
    setActiveChannelName(null);
    setParticipants([]);
    setFullModalOpen(false);
  }, [activeChannelSlug]);

  const joinChannel = async (slug: string, name: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/voice/channels/${slug}/join`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        return { ok: false, error: data.error?.message || data.error || 'Failed to join voice channel' };
      }

      // Clean up previous room if any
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

      // 1. Connection Event Listeners
      room.on(RoomEvent.Connected, () => {
        setIsInCall(true);
        setActiveChannelSlug(slug);
        setActiveChannelName(name);
        playVcConnectSound();
        try {
          sessionStorage.setItem('atria_active_vc_slug', slug);
          sessionStorage.setItem('atria_active_vc_name', name);
        } catch {
          // Ignore storage
        }
        syncParticipants();
      });

      room.on(RoomEvent.Disconnected, () => {
        leaveChannel();
      });

      // 2. Audio Track Subscription: CRITICAL for hearing other participants!
      room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack, _pub, participant: RemoteParticipant) => {
        if (track.kind === Track.Kind.Audio) {
          // Attach native <audio> element to DOM so browser plays sound through speakers/headphones
          const element = track.attach();
          element.autoplay = true;
          attachedAudioElements.current.set(`${participant.identity}_${track.sid}`, element);
          syncParticipants();
        }
      });

      room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack, _pub, participant: RemoteParticipant) => {
        const key = `${participant.identity}_${track.sid}`;
        const el = attachedAudioElements.current.get(key);
        if (el) {
          track.detach(el);
          el.remove();
          attachedAudioElements.current.delete(key);
        }
        syncParticipants();
      });

      // 3. Participant Lifecycle Updates
      room.on(RoomEvent.ParticipantConnected, () => syncParticipants());
      room.on(RoomEvent.ParticipantDisconnected, (rp: RemoteParticipant) => {
        // Clean up any remaining tracks from this participant
        attachedAudioElements.current.forEach((el, k) => {
          if (k.startsWith(rp.identity)) {
            el.remove();
            attachedAudioElements.current.delete(k);
          }
        });
        syncParticipants();
      });
      room.on(RoomEvent.TrackMuted, () => syncParticipants());
      room.on(RoomEvent.TrackUnmuted, () => syncParticipants());
      room.on(RoomEvent.ParticipantMetadataChanged, () => syncParticipants());

      // 4. Live Active Speakers Changed (Discord-like glowing ring indicator)
      room.on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
        const activeIds = new Set(speakers.map((s) => s.identity));
        syncParticipants(activeIds);
      });

      // Connect to LiveKit SFU server
      const wsUrl = data.serverUrl || (window.location.protocol === 'https:' ? 'wss:' : 'ws:') + `//${window.location.host}`;
      await room.connect(wsUrl, data.token);

      // Start with microphone initially muted
      await room.localParticipant.setMicrophoneEnabled(false);
      setIsMuted(true);
      syncParticipants();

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
    if (newMute) {
      playMicMuteSound();
    } else {
      playMicUnmuteSound();
    }
    syncParticipants();
  };

  // Push-to-Talk via Spacebar
  useEffect(() => {
    if (!isInCall || !isPushToTalk) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && e.target === document.body && isMuted) {
        e.preventDefault();
        roomRef.current?.localParticipant.setMicrophoneEnabled(true);
        setIsMuted(false);
        playMicUnmuteSound();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isMuted) {
        roomRef.current?.localParticipant.setMicrophoneEnabled(false);
        setIsMuted(true);
        playMicMuteSound();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isInCall, isPushToTalk, isMuted]);

  // Page unload & Refresh cleanup: send beacon to leave cleanly
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (activeChannelSlug) {
        navigator.sendBeacon(`/api/voice/channels/${activeChannelSlug}/leave`);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [activeChannelSlug]);

  const value: VoiceContextValue = {
    isInCall,
    activeChannelSlug,
    activeChannelName,
    isMuted,
    isPushToTalk,
    isFullModalOpen,
    participants,
    joinChannel,
    leaveChannel,
    toggleMute,
    setPushToTalk,
    setFullModalOpen,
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
