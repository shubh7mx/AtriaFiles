import React, { useState, useEffect } from 'react';
import { useLocation, Link, NavLink } from 'react-router-dom';
import {
  Flame,
  Users,
  Bell,
  MessageSquare,
} from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { NotificationDropdown } from '../notifications/NotificationDropdown';
import { PrivacyShield } from './PrivacyShield';
import { MobileFloatingNav } from './MobileFloatingNav';
import { SmartPwaInstallPrompt } from './SmartPwaInstallPrompt';
import { useAuth } from '../../lib/auth';

export interface AppShellProps {
  children: React.ReactNode;
}

function Icon({
  icon: IconComponent,
  size = 18,
  strokeWidth = 2,
  className = '',
}: {
  icon: any;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  return <IconComponent size={size} strokeWidth={strokeWidth} className={className} />;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();

  const [isNotifOpen, setIsNotifOpen] = useState(false);

  // Full-bleed workspace pages (Rooms, Messages) fill 100% of the content column
  const isWorkspace =
    location.pathname.startsWith('/rooms/') ||
    location.pathname.startsWith('/messages/') ||
    location.pathname.startsWith('/r/');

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

  const currentUser = user || {
    handle: 'GuestStudent',
    role: 'member' as const,
  };

  return (
    <div className="flex flex-col h-full h-[100dvh] w-full overflow-hidden bg-[#07070A] text-[#ECECF1]">
      <div className="flex flex-1 w-full h-full min-h-0 overflow-hidden">
        {/* 1. Desktop Mini Navigation Rail (768px - 1279px) */}
        <aside className="hidden md:flex xl:hidden flex-col justify-between w-16 shrink-0 border-r border-white/10 py-4 px-2 h-full bg-[#07070A] z-20 select-none min-h-0">
          <div className="flex flex-col items-center gap-4">
            <Link to="/home" title="AtriaFiles" aria-label="Home">
              <img
                src="/logo.svg"
                alt="AtriaFiles Logo"
                className="w-8 h-8 object-contain drop-shadow-[0_0_8px_rgba(229,32,47,0.4)] hover:scale-105 transition-transform"
              />
            </Link>

            <div className="w-8 h-[1px] bg-white/10 my-1" />

            <nav className="flex flex-col items-center gap-2 w-full">
              <NavLink
                to="/rooms"
                title="Rooms & Channels"
                aria-label="Rooms"
                className={({ isActive }) =>
                  `w-10 h-10 rounded-xl transition-all flex items-center justify-center ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.04]'
                  }`
                }
              >
                <Icon icon={MessageSquare} size={20} />
              </NavLink>

              <NavLink
                to="/confessions"
                title="Confessions"
                aria-label="Confessions"
                className={({ isActive }) =>
                  `w-10 h-10 rounded-xl transition-all flex items-center justify-center ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.04]'
                  }`
                }
              >
                <Icon icon={Flame} size={20} />
              </NavLink>

              <NavLink
                to="/collab"
                title="Project Collab"
                aria-label="Collab"
                className={({ isActive }) =>
                  `w-10 h-10 rounded-xl transition-all flex items-center justify-center ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.04]'
                  }`
                }
              >
                <Icon icon={Users} size={20} />
              </NavLink>
            </nav>
          </div>

          <div className="pt-2 flex flex-col items-center gap-3">
            <PrivacyShield />
            <Link to="/me" title={currentUser.handle} aria-label="Profile">
              <Avatar name={currentUser.handle} size="sm" />
            </Link>
          </div>
        </aside>

        {/* 2. Desktop Full Navigation Sidebar (1280px and up) */}
        <aside className="hidden xl:flex flex-col justify-between w-64 shrink-0 border-r border-white/10 p-4 h-full bg-[#07070A] z-20 select-none min-h-0">
          <div className="space-y-4 shrink-0">
            {/* Header / Logo */}
            <div className="flex items-center justify-between px-1">
              <Link to="/home" className="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
                <img
                  src="/logo.svg"
                  alt="AtriaFiles Logo"
                  className="w-7 h-7 object-contain drop-shadow-[0_0_8px_rgba(229,32,47,0.3)]"
                />
                <span className="font-sans font-bold text-base tracking-tight text-white">
                  AtriaFiles
                </span>
              </Link>

              <div className="flex items-center gap-1">
                <PrivacyShield />
                <button
                  type="button"
                  aria-label="Open Notifications"
                  onClick={() => setIsNotifOpen(true)}
                  className="p-1.5 rounded-lg text-[#8E8E9A] hover:text-white hover:bg-white/10 transition-colors cursor-pointer relative"
                >
                  <Bell className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Navigation Links */}
            <nav className="space-y-1 font-sans">
              <NavLink
                to="/rooms"
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#ECECF1] hover:bg-white/[0.04] hover:text-white'
                  }`
                }
              >
                <Icon icon={MessageSquare} size={16} />
                <span>Campus Rooms</span>
              </NavLink>

              <NavLink
                to="/confessions"
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#ECECF1] hover:bg-white/[0.04] hover:text-white'
                  }`
                }
              >
                <Icon icon={Flame} size={16} />
                <span>Confessions</span>
              </NavLink>

              <NavLink
                to="/collab"
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#ECECF1] hover:bg-white/[0.04] hover:text-white'
                  }`
                }
              >
                <Icon icon={Users} size={16} />
                <span>Project Collab</span>
              </NavLink>
            </nav>
          </div>

          {/* User Account / Profile Footer */}
          <div className="pt-3 border-t border-white/10 shrink-0">
            <Link
              to="/me"
              className="flex items-center gap-2.5 p-2 rounded-xl bg-white/[0.02] border border-white/5 hover:border-white/20 transition-all group"
            >
              <Avatar name={currentUser.handle} size="sm" />
              <div className="min-w-0 flex-1 text-left">
                <span className="text-xs font-bold text-white block truncate group-hover:text-[#FF5A66]">
                  @{currentUser.handle}
                </span>
                <span className="text-[10px] text-[#8E8E9A] capitalize block truncate">
                  {currentUser.role}
                </span>
              </div>
            </Link>
          </div>
        </aside>

        {/* 3. Primary Main Viewport */}
        <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#07070A] relative select-text">
          {isWorkspace ? (
            <div className="w-full h-full flex flex-col flex-1 min-h-0 overflow-hidden">
              {children}
            </div>
          ) : (
            <div className="w-full h-full flex-1 overflow-y-auto px-4 md:px-6 lg:px-8 py-6 select-text custom-thin-scrollbar">
              <div className="w-full max-w-[1100px] mx-auto min-h-0 pb-16">
                {children}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Notifications Drawer */}
      <NotificationDropdown
        isOpen={isNotifOpen}
        onClose={() => setIsNotifOpen(false)}
      />

      {/* Smart PWA Install Prompt */}
      <SmartPwaInstallPrompt />

      {/* Mobile Floating Nav (58px floating pill) */}
      <MobileFloatingNav />
    </div>
  );
};
