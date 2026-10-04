import React, { useState, useEffect } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Menu,
  Flame,
  Users,
} from 'lucide-react';
import { SheetModal } from '../ui/SheetModal';
import { QuickSwitcherModal } from '../navigation/QuickSwitcherModal';
import { NotificationDropdown } from '../notifications/NotificationDropdown';
import { NotificationPermissionBanner } from '../notifications/NotificationPermissionBanner';
import { PrivacyShield } from './PrivacyShield';
import { MobileFloatingNav } from './MobileFloatingNav';
import { SmartPwaInstallPrompt } from './SmartPwaInstallPrompt';
import { NavigationContent } from '../../navigation/NavigationContent';

export interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const [isQuickSwitcherOpen, setIsQuickSwitcherOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isChoiceSheetOpen, setIsChoiceSheetOpen] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  // Notifications unread count badge
  const { data: notifData } = useQuery<{ ok: boolean; unreadCount: number }>({
    queryKey: ['notifications', 'badge-appshell'],
    queryFn: async () => {
      const res = await fetch('/api/notifications', { credentials: 'include' });
      if (!res.ok) return { ok: true, unreadCount: 0 };
      return res.json();
    },
    refetchInterval: 15_000,
  });

  const unreadNotifCount = notifData?.unreadCount ?? 0;

  // Full-bleed workspace pages (Rooms chat, Messages thread) fill 100% of the content column
  const isWorkspace =
    location.pathname.startsWith('/rooms/') ||
    location.pathname.startsWith('/messages/') ||
    location.pathname.startsWith('/r/');

  // Global Quick Switcher Shortcut (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsQuickSwitcherOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Visual Viewport resize listener for mobile keyboard handling
  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;

    const handleResize = () => {
      if (!window.visualViewport) return;
      document.documentElement.style.setProperty('--app-height', `${window.visualViewport.height}px`);
    };

    window.visualViewport.addEventListener('resize', handleResize);
    window.visualViewport.addEventListener('scroll', handleResize);
    handleResize();

    return () => {
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('scroll', handleResize);
    };
  }, []);

  return (
    <div className="flex flex-col h-full h-[100dvh] w-full overflow-hidden bg-[#07070A] text-[#ECECF1] font-sans">
      {/* Mobile Top Bar on Top-Level Pages */}
      {!isWorkspace && (
        <header className="md:hidden h-14 border-b border-white/10 px-4 flex items-center justify-between bg-[#121218]/95 backdrop-blur-xl shrink-0 z-30 select-none">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open Navigation Drawer"
              onClick={() => setIsMobileDrawerOpen(true)}
              className="p-1.5 rounded-xl text-[#8E8E9A] hover:text-white hover:bg-white/10 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link to="/home" className="flex items-center gap-2">
              <img
                src="/logo.svg"
                alt="AtriaFiles Logo"
                className="w-7 h-7 object-contain drop-shadow-[0_0_8px_rgba(229,32,47,0.4)]"
              />
              <span className="font-bold text-base text-white tracking-tight">
                AtriaFiles<span className="text-[#E5202F]">_</span>
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-1.5">
            <PrivacyShield />
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => setIsNotifOpen(true)}
              className="p-1.5 rounded-lg text-[#8E8E9A] hover:text-white hover:bg-white/10 transition-colors relative"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute 0.5 top-0.5 right-0.5 w-2 h-2 rounded-full bg-[#E5202F] shadow-[0_0_8px_rgba(229,32,47,0.8)]" />
              )}
            </button>
          </div>
        </header>
      )}

      {/* Main App Layout Grid */}
      <div className="flex flex-1 w-full h-full min-h-0 overflow-hidden">
        {/* 1. Tablet Icon Rail (768px - 1279px) - 72px width */}
        <aside className="hidden md:flex xl:hidden flex-col w-[72px] shrink-0 border-r border-white/10 h-full bg-[#07070A] z-20 select-none min-h-0">
          <NavigationContent
            variant="rail"
            onOpenNewModal={() => setIsChoiceSheetOpen(true)}
          />
        </aside>

        {/* 2. Desktop Full Sidebar (1280px and up) - 280px width */}
        <aside className="hidden xl:flex flex-col w-[280px] shrink-0 border-r border-white/10 h-full bg-[#07070A] z-20 select-none min-h-0">
          <NavigationContent
            variant="sidebar"
            onOpenNewModal={() => setIsChoiceSheetOpen(true)}
          />
        </aside>

        {/* 3. Primary Content Viewport */}
        <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#07070A] relative select-text">
          {isWorkspace ? (
            <div className="w-full h-full flex flex-col flex-1 min-h-0 overflow-hidden">
              {children}
            </div>
          ) : (
            <div className="w-full h-full flex-1 overflow-y-auto px-4 md:px-8 lg:px-12 py-6 select-text custom-thin-scrollbar">
              <div className="w-full max-w-[1280px] mx-auto min-h-0 pb-20">
                {children}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Slide-in Drawer with identical navigation items */}
      {isMobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex select-none font-sans animate-in fade-in duration-200">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
            onClick={() => setIsMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-4/5 max-w-xs h-full bg-[#0D0D14] border-r border-white/10 shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-250">
            <NavigationContent
              variant="drawer"
              onCloseDrawer={() => setIsMobileDrawerOpen(false)}
              onOpenNewModal={() => setIsChoiceSheetOpen(true)}
            />
          </div>
        </div>
      )}

      {/* Create New Post Choice Sheet Modal */}
      <SheetModal
        isOpen={isChoiceSheetOpen}
        onClose={() => setIsChoiceSheetOpen(false)}
        title="Create on AtriaFiles"
      >
        <div className="space-y-3 text-left font-sans select-none">
          <button
            type="button"
            onClick={() => {
              setIsChoiceSheetOpen(false);
              navigate('/confessions');
            }}
            className="w-full p-4 rounded-2xl bg-white/[0.04] border border-white/10 hover:border-[#E5202F]/50 flex items-center gap-3 transition-all cursor-pointer text-left"
          >
            <div className="p-2 rounded-xl bg-[#E5202F]/15 text-[#E5202F]">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <span className="text-sm font-bold text-white block">Submit Anonymous Confession</span>
              <span className="text-xs text-[#8E8E9A] block mt-0.5">Anonymous campus thoughts &amp; stories</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsChoiceSheetOpen(false);
              navigate('/collab');
            }}
            className="w-full p-4 rounded-2xl bg-white/[0.04] border border-white/10 hover:border-[#30D158]/50 flex items-center gap-3 transition-all cursor-pointer text-left"
          >
            <div className="p-2 rounded-xl bg-[#30D158]/15 text-[#30D158]">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <span className="text-sm font-bold text-white block">Post Project Collab</span>
              <span className="text-xs text-[#8E8E9A] block mt-0.5">Find teammates for hackathons &amp; study</span>
            </div>
          </button>
        </div>
      </SheetModal>

      {/* Quick Switcher Modal */}
      <QuickSwitcherModal
        isOpen={isQuickSwitcherOpen}
        onClose={() => setIsQuickSwitcherOpen(false)}
      />

      {/* Notifications Drawer */}
      <NotificationDropdown
        isOpen={isNotifOpen}
        onClose={() => setIsNotifOpen(false)}
      />

      {/* Smart PWA Install Prompt */}
      <SmartPwaInstallPrompt />

      {/* Browser Web Push / Live Notification Permission Banner */}
      <NotificationPermissionBanner />

      {/* Mobile Floating Nav (58px floating pill) */}
      <MobileFloatingNav />
    </div>
  );
};
