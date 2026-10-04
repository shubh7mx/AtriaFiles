import {
  Room,
  RoomEvent,
  Track,
  type RemoteTrack,
  type RemoteParticipant,
  type Participant,
} from 'livekit-client';
import {
  playVcConnectSound,
  playVcDisconnectSound,
  playMicMuteSound,
  playMicUnmuteSound,
} from './soundEffects';

export type VoiceConnectionState =
  | 'idle'
  | 'resuming'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'failed'
  | 'taken-over';

export interface VoiceParticipant {
  identity: string;
  handle: string;
  avatarConfig?: any;
  role: string;
  isSpeaking: boolean;
  isMuted: boolean;
  isDeafened: boolean;
  isLocal: boolean;
}

export type VoiceStoreListener = (store: VoiceStore) => void;

class VoiceStore {
  private static instance: VoiceStore | null = null;

  public state: VoiceConnectionState = 'idle';
  public activeChannelSlug: string | null = null;
  public activeChannelName: string | null = null;
  public isMuted = true;
  public isDeafened = false;
  public isPushToTalk = false;
  public isFullModalOpen = false;
  public isAudioPlaybackBlocked = false;
  public participants: VoiceParticipant[] = [];
  public failureReason: string | null = null;

  private room: Room | null = null;
  private attachedElements = new Map<string, HTMLMediaElement>();
  private listeners = new Set<VoiceStoreListener>();
  private watchdogTimer: ReturnType<typeof setTimeout> | null = null;

  private constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => {
        if (this.activeChannelSlug) {
          navigator.sendBeacon(`/api/voice/channels/${this.activeChannelSlug}/leave`);
        }
      });
    }
  }

  public setFullModalOpen(open: boolean): void {
    this.isFullModalOpen = open;
    this.notify();
  }

  public setPushToTalk(val: boolean): void {
    this.isPushToTalk = val;
    this.notify();
  }

  public static get(): VoiceStore {
    if (!VoiceStore.instance) {
      VoiceStore.instance = new VoiceStore();
    }
    return VoiceStore.instance;
  }

  public subscribe(listener: VoiceStoreListener): () => void {
    this.listeners.add(listener);
    listener(this);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((l) => l(this));
  }

  private startWatchdog(): void {
    this.clearWatchdog();
    this.watchdogTimer = setTimeout(() => {
      if (this.state === 'connecting' || this.state === 'resuming') {
        this.state = 'failed';
        this.failureReason = 'Connection timed out. Please retry.';
        this.notify();
      }
    }, 15000);
  }

  private clearWatchdog(): void {
    if (this.watchdogTimer) {
      clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  /**
   * Checks server session upon initial load & resumes if connected
   */
  public async checkAndResume(): Promise<void> {
    if (this.state === 'connected' || this.state === 'connecting') return;

    try {
      const res = await fetch('/api/voice/me', { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();

      if (data.ok && data.connected && data.channelSlug && !this.room) {
        this.state = 'resuming';
        this.activeChannelSlug = data.channelSlug;
        this.activeChannelName = data.channelName;
        this.notify();

        await this.join(data.channelSlug, data.channelName, true);
      }
    } catch {
      // Offline / error
    }
  }

  public async join(slug: string, name: string, isResume = false): Promise<{ ok: boolean; error?: string }> {
    this.clearWatchdog();
    this.state = isResume ? 'resuming' : 'connecting';
    this.activeChannelSlug = slug;
    this.activeChannelName = name;
    this.failureReason = null;
    this.notify();
    this.startWatchdog();

    try {
      const res = await fetch(`/api/voice/channels/${slug}/join`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();

      if (!res.ok || !data.token) {
        this.clearWatchdog();
        this.state = 'failed';
        this.failureReason = data.error?.message || data.error || 'Failed to obtain access token';
        this.notify();
        return { ok: false, error: this.failureReason || 'Failed to obtain access token' };
      }

      if (this.room) {
        this.room.disconnect();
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
      this.room = room;

      // Event handlers
      room.on(RoomEvent.Connected, () => {
        this.clearWatchdog();
        this.state = 'connected';
        playVcConnectSound();
        this.syncParticipants();
        this.notify();
      });

      room.on(RoomEvent.Reconnecting, () => {
        this.state = 'reconnecting';
        this.notify();
      });

      room.on(RoomEvent.Reconnected, () => {
        this.state = 'connected';
        this.syncParticipants();
        this.notify();
      });

      room.on(RoomEvent.Disconnected, () => {
        this.handleDisconnect();
      });

      room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
        this.isAudioPlaybackBlocked = !room.canPlaybackAudio;
        this.notify();
      });

      // Audio track attachment
      room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack, _pub, participant: RemoteParticipant) => {
        if (track.kind === Track.Kind.Audio) {
          const el = track.attach();
          el.autoplay = true;
          this.attachedElements.set(`${participant.identity}_${track.sid}`, el);
          this.syncParticipants();
          this.notify();
        }
      });

      room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack, _pub, participant: RemoteParticipant) => {
        const key = `${participant.identity}_${track.sid}`;
        const el = this.attachedElements.get(key);
        if (el) {
          track.detach(el);
          el.remove();
          this.attachedElements.delete(key);
        }
        this.syncParticipants();
        this.notify();
      });

      room.on(RoomEvent.ParticipantConnected, () => {
        this.syncParticipants();
        this.notify();
      });

      room.on(RoomEvent.ParticipantDisconnected, () => {
        this.syncParticipants();
        this.notify();
      });

      room.on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
        const activeIds = new Set(speakers.map((s) => s.identity));
        this.syncParticipants(activeIds);
        this.notify();
      });

      const wsUrl = data.serverUrl || (window.location.protocol === 'https:' ? 'wss:' : 'ws:') + `//${window.location.host}`;
      await room.connect(wsUrl, data.token);

      // Start with microphone initially muted
      try {
        await room.localParticipant.setMicrophoneEnabled(false);
      } catch {
        // Ignore mic permission on initial passive join
      }
      this.isMuted = true;
      this.syncParticipants();
      this.notify();

      return { ok: true };
    } catch (err: any) {
      this.clearWatchdog();
      this.state = 'failed';
      this.failureReason = err?.message || 'Failed to connect to voice';
      this.notify();
      return { ok: false, error: this.failureReason || undefined };
    }
  }

  public async toggleMute(): Promise<void> {
    if (!this.room) return;
    const nextMute = !this.isMuted;
    await this.room.localParticipant.setMicrophoneEnabled(!nextMute);
    this.isMuted = nextMute;
    if (nextMute) {
      playMicMuteSound();
    } else {
      playMicUnmuteSound();
    }
    this.syncParticipants();
    this.notify();
  }

  public toggleDeafen(): void {
    this.isDeafened = !this.isDeafened;
    this.attachedElements.forEach((el) => {
      el.muted = this.isDeafened;
    });
    this.notify();
  }

  public unlockAudio(): void {
    if (this.room) {
      this.room.startAudio().then(() => {
        this.isAudioPlaybackBlocked = false;
        this.notify();
      });
    }
  }

  public async leave(): Promise<void> {
    try {
      await fetch('/api/voice/leave', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Best effort
    }
    this.handleDisconnect();
  }

  private handleDisconnect(): void {
    this.clearWatchdog();
    this.attachedElements.forEach((el) => {
      el.pause();
      el.srcObject = null;
      el.remove();
    });
    this.attachedElements.clear();

    if (this.room) {
      this.room.disconnect();
      this.room = null;
      playVcDisconnectSound();
    }

    this.state = 'idle';
    this.activeChannelSlug = null;
    this.activeChannelName = null;
    this.participants = [];
    this.isFullModalOpen = false;
    this.notify();
  }

  private syncParticipants(activeSpeakerIds: Set<string> = new Set()): void {
    if (!this.room) {
      this.participants = [];
      return;
    }

    const list: VoiceParticipant[] = [];

    // Local
    if (this.room.localParticipant) {
      const lp = this.room.localParticipant;
      let meta: any = {};
      try {
        if (lp.metadata) meta = JSON.parse(lp.metadata);
      } catch {
        meta = {};
      }
      const audioPub = Array.from(lp.audioTrackPublications.values())[0];
      const isMuted = !audioPub || audioPub.isMuted;
      const handle = meta.handle || lp.name || 'Operative';

      list.push({
        identity: lp.identity,
        handle,
        avatarConfig: meta.avatarConfig,
        role: meta.role || 'member',
        isSpeaking: activeSpeakerIds.has(lp.identity),
        isMuted,
        isDeafened: this.isDeafened,
        isLocal: true,
      });
    }

    // Remote
    this.room.remoteParticipants.forEach((rp: RemoteParticipant) => {
      let meta: any = {};
      try {
        if (rp.metadata) meta = JSON.parse(rp.metadata);
      } catch {
        meta = {};
      }
      const audioPub = Array.from(rp.audioTrackPublications.values())[0];
      const isMuted = !audioPub || audioPub.isMuted;
      const handle = meta.handle || rp.name || 'Operative';

      list.push({
        identity: rp.identity,
        handle,
        avatarConfig: meta.avatarConfig,
        role: meta.role || 'member',
        isSpeaking: activeSpeakerIds.has(rp.identity),
        isMuted,
        isDeafened: false,
        isLocal: false,
      });
    });

    this.participants = list;
  }
}

export const voiceStore = VoiceStore.get();
