import React from 'react';
import { Mic, MicOff, PhoneOff, Maximize2, Headphones } from 'lucide-react';
import { useVoice } from '../../lib/voiceContext';

export const VoiceMiniPlayer: React.FC = () => {
  const {
    isInCall,
    activeChannelName,
    isMuted,
    isDeafened,
    state,
    toggleMute,
    toggleDeafen,
    leaveChannel,
    setFullModalOpen,
  } = useVoice();

  if (!isInCall && state !== 'resuming') return null;

  return (
    <div
      className="fixed bottom-16 md:bottom-4 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-md p-3 rounded-2xl bg-[#121218]/98 border border-[#30D158]/40 shadow-[0_16px_40px_rgba(0,0,0,0.9),0_0_24px_rgba(48,209,88,0.25)] backdrop-blur-2xl flex items-center justify-between gap-3 animate-in slide-in-from-bottom-4 duration-200"
      role="region"
      aria-label="Active voice channel bar"
    >
      {/* Clickable body to expand full mode */}
      <div
        onClick={() => setFullModalOpen(true)}
        role="button"
        tabIndex={0}
        aria-label="Expand voice channel full mode"
        className="flex items-center gap-2.5 min-w-0 truncate text-left cursor-pointer flex-1 select-none hover:opacity-90 transition-opacity"
      >
        <span className="w-2.5 h-2.5 rounded-full bg-[#30D158] animate-pulse shrink-0" />
        <div className="truncate">
          <div className="text-xs font-bold text-white font-sans truncate flex items-center gap-1.5">
            <span>{activeChannelName || 'General Lounge Voice'}</span>
            <Maximize2 className="w-3 h-3 text-[#8E8E9A]" />
          </div>
          <div className="text-[10px] text-[#30D158] font-sans">
            {state === 'resuming' ? 'Resuming connection...' : 'Tap to expand · Audio Live'}
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
          onClick={toggleMute}
          title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
          className={`p-2 rounded-xl border transition-all cursor-pointer ${
            isMuted
              ? 'bg-white/5 border-white/10 text-[#8E8E9A] hover:text-white'
              : 'bg-[#30D158]/15 border-[#30D158]/40 text-[#30D158]'
          }`}
        >
          {isMuted ? <MicOff className="w-4 h-4 text-[#FF5A66]" /> : <Mic className="w-4 h-4" />}
        </button>

        <button
          type="button"
          aria-label={isDeafened ? 'Undeafen audio' : 'Deafen audio'}
          onClick={toggleDeafen}
          title={isDeafened ? 'Undeafen audio' : 'Deafen audio'}
          className={`p-2 rounded-xl border transition-all cursor-pointer ${
            isDeafened
              ? 'bg-[#E5202F]/20 border-[#E5202F]/50 text-[#FF5A66]'
              : 'bg-white/5 border-white/10 text-[#8E8E9A] hover:text-white'
          }`}
        >
          <div className="relative">
            <Headphones className="w-4 h-4" />
            {isDeafened && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#E5202F]" />
            )}
          </div>
        </button>

        <button
          type="button"
          aria-label="Disconnect from voice channel"
          onClick={leaveChannel}
          title="Disconnect from voice"
          className="p-2 rounded-xl bg-[#E5202F]/15 border border-[#E5202F]/40 text-[#FF5A66] hover:bg-[#E5202F]/25 transition-all cursor-pointer"
        >
          <PhoneOff className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
