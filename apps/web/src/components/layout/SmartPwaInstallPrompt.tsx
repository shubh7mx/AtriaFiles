import React, { useState, useEffect } from 'react';
import { Download, X, Share } from 'lucide-react';
import { Button, GlowCard } from '../ui';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const SmartPwaInstallPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showIosInstructions, setShowIosInstructions] = useState(false);

  useEffect(() => {
    // 1. Check if already standalone / installed
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    if (isStandalone) return;

    // 2. Check touch eligibility (<820px or coarse pointer)
    const isTouch = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 820;
    if (!isTouch) return;

    // 3. Check dismissal snooze rules from localStorage
    const dismissCount = Number(localStorage.getItem('atria_pwa_dismiss_count') || '0');
    const snoozeUntil = Number(localStorage.getItem('atria_pwa_snooze_until') || '0');
    if (dismissCount >= 3 || Date.now() < snoozeUntil) return;

    // 4. iOS detection
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIos(isIosDevice);

    // 5. Android Chrome beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);

      // Delay prompt appearance by 20s to ensure non-intrusive timing
      setTimeout(() => {
        setIsVisible(true);
      }, 20_000);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // On iOS, trigger non-intrusive card after 25s
    if (isIosDevice) {
      const timer = setTimeout(() => {
        setIsVisible(true);
      }, 25_000);
      return () => clearTimeout(timer);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (isIos) {
      setShowIosInstructions(true);
      return;
    }

    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        localStorage.setItem('atria_pwa_dismiss_count', '99'); // Permanently clear
      }
      setIsVisible(false);
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setIsVisible(false);
    const count = Number(localStorage.getItem('atria_pwa_dismiss_count') || '0') + 1;
    localStorage.setItem('atria_pwa_dismiss_count', String(count));

    // Snooze: 14 days for 1st dismiss, 60 days for 2nd, permanent for 3rd
    const snoozeDays = count === 1 ? 14 : count === 2 ? 60 : 3650;
    localStorage.setItem('atria_pwa_snooze_until', String(Date.now() + snoozeDays * 24 * 60 * 60 * 1000));
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-40 max-w-sm mx-auto animate-in slide-in-from-bottom-5 duration-300 font-sans select-none">
      <GlowCard intensity="high" className="p-4 bg-[#121218]/98 border border-white/20 shadow-2xl backdrop-blur-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="AtriaFiles App Icon"
              className="w-10 h-10 rounded-xl object-contain shrink-0 border border-white/10"
            />
            <div className="min-w-0">
              <span className="text-xs font-bold text-white block font-sans">Install AtriaFiles</span>
              <p className="text-[11px] text-[#8E8E9A] leading-relaxed font-sans mt-0.5">
                Instant campus alerts, smooth gestures &amp; full-screen view.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
            className="text-[#8E8E9A] hover:text-white p-1 rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 mt-3 pt-2 border-t border-white/10">
          <Button variant="ghost" size="sm" onClick={handleDismiss} className="text-xs text-[#8E8E9A]">
            Not now
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Download className="w-3.5 h-3.5" />}
            onClick={handleInstallClick}
            className="text-xs shadow-[0_0_12px_rgba(229,32,47,0.35)]"
          >
            Install
          </Button>
        </div>

        {/* iOS Step-by-Step Instructions Sheet */}
        {showIosInstructions && (
          <div className="mt-3 p-3 rounded-xl bg-black/50 border border-white/10 text-left text-xs space-y-2">
            <div className="font-bold text-white flex items-center gap-1.5">
              <Share className="w-3.5 h-3.5 text-[#5E9EFF]" />
              <span>How to Install on iPhone:</span>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-[#ECECF1] text-[11px]">
              <li>Tap the <span className="font-semibold text-white">Share</span> button at the bottom of Safari.</li>
              <li>Scroll down and select <span className="font-semibold text-white">Add to Home Screen</span>.</li>
              <li>Tap <span className="font-semibold text-white">Add</span> in the top right corner.</li>
            </ol>
          </div>
        )}
      </GlowCard>
    </div>
  );
};
