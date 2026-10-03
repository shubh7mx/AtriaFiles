import React from 'react';
import {
  Mic,
  MicOff,
  PhoneOff,
  Minimize2,
  Users,
  Radio,
} from 'lucide-react';
import { useVoice, type VoiceParticipant } from '../../lib/voiceContext';
import { Avatar, Button, Badge } from '../ui';

export const VoiceChannelModal: React.FC = () => {
  const {
    isInCall,
    activeChannelName,
    isMuted,
    isPushToTalk,
    isFullModalOpen,
    participants,
    toggleMute,
    leaveChannel,
    setPushToTalk,
    setFullModalOpen,
  } = useVoice();

  if (!isInCall || !isFullModalOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${activeChannelName || 'Voice Channel'} Full Mode`}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#07070A]/95 backdrop-blur-2xl text-left select-none animate-in fade-in duration-200"
    >
      {/* 1. Header: Channel Name, Status & Minimize */}
      <header className="px-4 md:px-6 h-16 border-b border-white/10 flex items-center justify-between shrink-0 bg-[#121218]/60">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#30D158]/15 border border-[#30D158]/30 text-[#30D158] flex items-center justify-center">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-white font-sans">
                {activeChannelName || 'General Lounge Voice'}
              </h2>
              <Badge variant="accent" size="sm">
                VOICE LIVE
              </Badge>
            </div>
            <span className="text-[11px] text-[#30D158] font-sans flex items-center gap-1.5 mt-0.5" data-meta="true">
              <Users className="w-3.5 h-3.5" />
              {participants.length} {participants.length === 1 ? 'participant' : 'participants'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Minimize to mini-player bar"
            onClick={() => setFullModalOpen(false)}
            className="p-2 rounded-xl border border-white/10 text-[#8E8E9A] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <Minimize2 className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* 2. Center: Responsive Participant Grid (Discord-style speaking rings) */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 place-content-start">
        {participants.map((p: VoiceParticipant) => {
          return (
            <div
              key={p.identity}
              className={`p-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-3 relative ${
                p.isSpeaking
                  ? 'bg-white/[0.06] border-[#30D158]/50 shadow-[0_0_24px_rgba(48,209,88,0.25)]'
                  : 'bg-[#121218]/80 border-white/10'
              }`}
            >
              {/* Discord-like Glowing Speaking Ring */}
              <div className="relative">
                <Avatar
                  name={p.handle}
                  size={64}
                  className={`transition-all duration-150 ${
                    p.isSpeaking
                      ? 'ring-4 ring-[#30D158] ring-offset-2 ring-offset-[#121218] shadow-[0_0_24px_rgba(48,209,88,0.8)] scale-105'
                      : 'ring-1 ring-white/10'
                  }`}
                />

                {/* Mute status badge */}
                {p.isMuted && (
                  <div className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-[#E5202F] text-white shadow-lg border border-black/50">
                    <MicOff className="w-3 h-3" />
                  </div>
                )}
              </div>

              <div className="text-center w-full truncate px-1">
                <span className="text-xs font-bold text-white font-sans truncate block">
                  {p.isLocal ? `${p.handle} (You)` : p.handle}
                </span>
                <span className="text-[10px] text-[#8E8E9A] font-sans capitalize block mt-0.5">
                  {p.role}
                </span>
              </div>
            </div>
          );
        })}
      </main>

      {/* 3. Bottom Controls Bar: Mute Toggle, PTT, and Disconnect */}
      <footer className="px-4 md:px-6 py-4 border-t border-white/10 flex items-center justify-between gap-4 bg-[#121218]/90 shrink-0">
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 cursor-pointer text-xs text-[#8E8E9A] hover:text-white transition-colors">
            <input
              type="checkbox"
              checked={isPushToTalk}
              onChange={(e) => setPushToTalk(e.target.checked)}
              className="rounded bg-white/10 border-white/20"
            />
            <span>Push-to-Talk (Space)</span>
          </label>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant={isMuted ? 'secondary' : 'primary'}
            size="md"
            leftIcon={isMuted ? <MicOff className="w-4 h-4 text-[#FF5A66]" /> : <Mic className="w-4 h-4 text-white" />}
            onClick={toggleMute}
            className={!isMuted ? 'bg-[#30D158] hover:bg-[#30D158]/90 text-black font-bold shadow-[0_0_20px_rgba(48,209,88,0.4)]' : ''}
          >
            {isMuted ? 'Muted' : 'Speaking'}
          </Button>

          <Button
            variant="danger"
            size="md"
            leftIcon={<PhoneOff className="w-4 h-4" />}
            onClick={leaveChannel}
            className="shadow-[0_0_20px_rgba(229,32,47,0.35)]"
          >
            Disconnect
          </Button>
        </div>
      </footer>
    </div>
  );
};
