import React from 'react';
import { Mic, MicOff, PhoneOff } from 'lucide-react';
import { useVoice } from '../../lib/voiceContext';

export const VoiceMiniPlayer: React.FC = () => {
  const { isInCall, activeChannelName, isMuted, toggleMute, leaveChannel } = useVoice();

  if (!isInCall) return null;

  return (
    <div
      className="fixed bottom-16 md:bottom-4 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-md p-3 rounded-2xl bg-[#121218]/95 border border-[#E5202F]/30 shadow-[0_16px_40px_rgba(0,0,0,0.9),0_0_24px_rgba(229,32,47,0.2)] backdrop-blur-xl flex items-center justify-between gap-3 animate-in slide-in-from-bottom-4 duration-200"
      role="region"
      aria-label="Active voice channel bar"
    >
      <div className="flex items-center gap-2.5 min-w-0 truncate text-left">
        <span className="w-2.5 h-2.5 rounded-full bg-[#30D158] animate-pulse shrink-0" />
        <div className="truncate">
          <div className="text-xs font-bold text-white font-sans truncate">
            {activeChannelName || 'Voice Channel'}
          </div>
          <div className="text-[10px] text-[#30D158] font-sans">Connected &bull; Audio Only</div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
          onClick={toggleMute}
          className={`p-2 rounded-xl border transition-all cursor-pointer ${
            isMuted
              ? 'bg-white/5 border-white/10 text-[#8E8E9A] hover:text-white'
              : 'bg-[#30D158]/15 border-[#30D158]/40 text-[#30D158]'
          }`}
        >
          {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <button
          type="button"
          aria-label="Disconnect from voice channel"
          onClick={leaveChannel}
          className="p-2 rounded-xl bg-[#E5202F]/15 border border-[#E5202F]/40 text-[#FF5A66] hover:bg-[#E5202F]/25 transition-all cursor-pointer"
        >
          <PhoneOff className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
