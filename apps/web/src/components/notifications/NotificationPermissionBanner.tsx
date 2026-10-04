import React from 'react';
import { Bell, X } from 'lucide-react';
import { Button } from '../ui';
import { useWebNotifications } from '../../lib/webNotifications';

export const NotificationPermissionBanner: React.FC = () => {
  const { isSupported, permission, showPrompt, requestPermission, dismissPrompt } = useWebNotifications();

  if (!isSupported || permission !== 'default' || !showPrompt) {
    return null;
  }

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 max-w-sm w-[calc(100vw-32px)] p-4 rounded-2xl bg-[#121218]/95 border border-[#FF3B47]/30 shadow-[0_8px_32px_rgba(0,0,0,0.8)] backdrop-blur-2xl text-left select-none animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#FF3B47]/15 border border-[#FF3B47]/30 flex items-center justify-center text-[#FF5A66] shrink-0">
            <Bell className="w-4 h-4 animate-bounce" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white font-sans">Enable Live Alerts</h4>
            <p className="text-[11px] text-[#8E8E9A] font-sans">
              Get notified for new DMs, squad invites, and trending posts.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={dismissPrompt}
          aria-label="Dismiss notification prompt"
          className="p-1 rounded-lg text-[#8E8E9A] hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center justify-end gap-2 mt-3 pt-2 border-t border-white/5">
        <button
          type="button"
          onClick={dismissPrompt}
          className="px-3 py-1.5 text-xs text-[#8E8E9A] hover:text-white transition-colors cursor-pointer"
        >
          Maybe later
        </button>
        <Button
          variant="primary"
          size="sm"
          onClick={requestPermission}
          className="rounded-xl shadow-[0_0_12px_rgba(255,59,71,0.4)] text-xs px-3.5 py-1.5"
        >
          Turn on Alerts
        </Button>
      </div>
    </div>
  );
};
