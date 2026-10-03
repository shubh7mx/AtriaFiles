import React, { useState, useEffect } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Home,
  MessageSquare,
  Users,
  Flame,
  Plus,
  Compass,
  Search,
  Shield,
  Sparkles,
  Award,
  Lock,
} from 'lucide-react';
import { Avatar, SheetModal, Button, Icon } from '../ui';
import { QuickSwitcherModal } from '../navigation/QuickSwitcherModal';
import { useAuth } from '../../lib/auth';
import { type GroupedRoomsResponse } from '@atrifiles/shared';

export interface AppShellProps {
  children: React.ReactNode;
  activeRoomSlug?: string;
  onOpenNewConfession?: () => void;
  onOpenNewCollab?: () => void;
  onOpenNewMessage?: () => void;
  onOpenProposeRoom?: () => void;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  activeRoomSlug,
  onOpenNewConfession,
  onOpenNewCollab,
  onOpenProposeRoom,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  // Navigation Modals
  const [isQuickSwitcherOpen, setIsQuickSwitcherOpen] = useState(false);
  const [isChoiceSheetOpen, setIsChoiceSheetOpen] = useState(false);
  const [isPwaBannerDismissed, setIsPwaBannerDismissed] = useState(false);
  const [pwaPrompt, setPwaPrompt] = useState<any>(null);

  // Global Keyboard Shortcuts (Ctrl+K or Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickSwitcherOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Capture PWA install prompt
  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setPwaPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPwa = async () => {
    if (pwaPrompt) {
      pwaPrompt.prompt();
      const choice = await pwaPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsPwaBannerDismissed(true);
      }
      setPwaPrompt(null);
    }
  };

  // Fetch Rooms for Directory in Wide Rail
  const { data: roomsData } = useQuery<GroupedRoomsResponse>({
    queryKey: ['rooms', 'grouped'],
    queryFn: async () => {
      const res = await fetch('/api/rooms', { credentials: 'include' });
      return res.json();
    },
    staleTime: 60_000,
  });

  // Fetch Daily Prompt for Desktop Right Column
  const { data: dailyPromptData } = useQuery<{
    prompt?: { id: string; promptText: string; responseCount: number; expiresAt: string };
  }>({
    queryKey: ['daily-prompt', 'today'],
    queryFn: async () => {
      const res = await fetch('/api/daily-prompt/today', { credentials: 'include' });
      return res.json();
    },
    staleTime: 120_000,
  });

  // Fetch Pinned Announcement for Desktop Right Column
  const { data: announcementData } = useQuery<{
    announcement?: { id: string; title: string; body: string; createdAt: string };
  }>({
    queryKey: ['announcements', 'pinned'],
    queryFn: async () => {
      const res = await fetch('/api/announcements/pinned', { credentials: 'include' });
      if (!res.ok) return { announcement: undefined };
      return res.json();
    },
    staleTime: 180_000,
  });

  const currentUser = user || {
    handle: 'Agent_048',
    avatarSeed: 48,
    role: 'member',
  };

  const isMac =
    typeof navigator !== 'undefined' &&
    navigator.platform.toUpperCase().indexOf('MAC') >= 0;
  const shortcutLabel = isMac ? '⌘K' : 'Ctrl+K';

  const openChoiceSheet = () => setIsChoiceSheetOpen(true);

  return (
    <div className="w-full h-dvh flex flex-col bg-[#07070A] text-[#ECECF1] overflow-hidden select-none font-sans">
      {/* -------------------------------------------------------------------
          Row 1: PWA Install Callout Banner (Dismissible)
         ------------------------------------------------------------------- */}
      {pwaPrompt && !isPwaBannerDismissed && (
        <div className="bg-[#E5202F]/10 border-b border-[#E5202F]/30 px-4 py-2 flex items-center justify-between text-xs z-30 shrink-0">
          <div className="flex items-center gap-2 text-white">
            <span className="w-2 h-2 rounded-full bg-[#E5202F] animate-pulse" />
            <span>Install AtriaFiles PWA for instant alerts &amp; offline access.</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="primary" size="sm" onClick={handleInstallPwa} className="h-7 text-xs">
              Install
            </Button>
            <button
              type="button"
              onClick={() => setIsPwaBannerDismissed(true)}
              className="text-[#8E8E9A] hover:text-white px-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* -------------------------------------------------------------------
          Row 2: App Core Layout (Sidebar + Content + Desktop Info)
         ------------------------------------------------------------------- */}
      <div className="w-full h-full flex overflow-hidden min-h-0">
        {/* 2a. Tablet Icon Rail (768px to 1279px) - 72px wide */}
        <aside className="hidden md:flex xl:hidden flex-col justify-between w-18 shrink-0 border-r border-white/10 py-3 items-center h-full bg-[#07070A] z-20 min-h-0">
          <div className="space-y-4 flex flex-col items-center w-full">
            <Link
              to="/home"
              className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center hover:bg-white/[0.08] transition-colors shadow-[0_0_12px_rgba(229,32,47,0.2)]"
            >
              <img src="/logo.svg" alt="AtriaFiles" className="w-7 h-7 object-contain" />
            </Link>

            <nav className="space-y-2 flex flex-col items-center w-full px-2">
              <button
                type="button"
                title={`Search (${shortcutLabel})`}
                aria-label={`Search (${shortcutLabel})`}
                onClick={() => setIsQuickSwitcherOpen(true)}
                className="w-full h-10 rounded-xl text-[#8E8E9A] hover:text-white hover:bg-white/[0.04] transition-all flex items-center justify-center cursor-pointer"
              >
                <Icon icon={Search} size={20} />
              </button>

              <NavLink
                to="/home"
                title="Home"
                aria-label="Home"
                className={({ isActive }) =>
                  `w-full h-10 rounded-xl transition-all flex items-center justify-center ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.04]'
                  }`
                }
              >
                <Icon icon={Home} size={20} />
              </NavLink>

              <NavLink
                to="/rooms"
                title="Rooms"
                aria-label="Rooms"
                className={({ isActive }) =>
                  `w-full h-10 rounded-xl transition-all flex items-center justify-center ${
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
                  `w-full h-10 rounded-xl transition-all flex items-center justify-center ${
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
                title="Collab"
                aria-label="Collab"
                className={({ isActive }) =>
                  `w-full h-10 rounded-xl transition-all flex items-center justify-center ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.04]'
                  }`
                }
              >
                <Icon icon={Users} size={20} />
              </NavLink>

              <NavLink
                to="/dm"
                title="Direct Messages"
                aria-label="Direct Messages"
                className={({ isActive }) =>
                  `w-full h-10 rounded-xl transition-all flex items-center justify-center ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.04]'
                  }`
                }
              >
                <Icon icon={Lock} size={20} />
              </NavLink>

              <button
                type="button"
                title="New Post"
                aria-label="New Post"
                onClick={openChoiceSheet}
                className="w-10 h-10 rounded-xl bg-[#E5202F] text-white flex items-center justify-center shadow-[0_0_14px_rgba(229,32,47,0.4)] hover:bg-[#FF3B47] transition-all cursor-pointer"
              >
                <Icon icon={Plus} size={20} strokeWidth={2} />
              </button>
            </nav>
          </div>

          <div className="pt-2">
            <Link to="/me" title={`@${currentUser.handle}`} aria-label="Profile">
              <Avatar name={currentUser.handle} size="sm" />
            </Link>
          </div>
        </aside>

        {/* 2b. Desktop Wide Navigation Sidebar (1280px and up) - 280px wide */}
        <aside className="hidden xl:flex flex-col justify-between w-70 shrink-0 border-r border-white/10 p-4 h-full bg-[#07070A] z-20 select-none min-h-0">
          {/* Fixed Top Block */}
          <div className="space-y-4 shrink-0">
            {/* Logo + Brand */}
            <div className="flex items-center justify-between px-1">
              <Link to="/home" className="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
                <img
                  src="/logo.svg"
                  alt="AtriaFiles Logo"
                  className="w-7 h-7 object-contain drop-shadow-[0_0_8px_rgba(229,32,47,0.3)]"
                />
                <span className="font-display font-bold text-base tracking-tight text-white font-mono">
                  AtriaFiles<span className="text-[#E5202F]">_</span>
                </span>
              </Link>
            </div>

            {/* Quick Switcher Trigger Bar */}
            <button
              type="button"
              onClick={() => setIsQuickSwitcherOpen(true)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-[#8E8E9A] hover:text-white hover:bg-white/[0.06] transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Icon icon={Search} size={14} />
                <span>Search rooms, tags...</span>
              </div>
              <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] text-[#8E8E9A]">
                {shortcutLabel}
              </kbd>
            </button>

            {/* Core Primary Navigation Links */}
            <nav className="space-y-1">
              <NavLink
                to="/home"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.04] border border-transparent'
                  }`
                }
              >
                <Icon icon={Home} size={16} />
                <span>Home Stream</span>
              </NavLink>

              <NavLink
                to="/rooms"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.04] border border-transparent'
                  }`
                }
              >
                <Icon icon={MessageSquare} size={16} />
                <span>Campus Rooms</span>
              </NavLink>

              <NavLink
                to="/confessions"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.04] border border-transparent'
                  }`
                }
              >
                <Icon icon={Flame} size={16} />
                <span>Confessions</span>
              </NavLink>

              <NavLink
                to="/collab"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.04] border border-transparent'
                  }`
                }
              >
                <Icon icon={Users} size={16} />
                <span>Collab &amp; Teams</span>
              </NavLink>

              <NavLink
                to="/dm"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30'
                      : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.04] border border-transparent'
                  }`
                }
              >
                <Icon icon={Lock} size={16} />
                <span>Direct Messages</span>
              </NavLink>
            </nav>

            {/* Quick Action Button */}
            <Button
              variant="primary"
              size="md"
              onClick={openChoiceSheet}
              className="w-full flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(229,32,47,0.35)] hover:shadow-[0_0_24px_rgba(229,32,47,0.5)]"
            >
              <Icon icon={Plus} size={16} strokeWidth={2.5} />
              <span>Create Post</span>
            </Button>
          </div>

          {/* Scrollable Channels Block */}
          <div className="flex-1 overflow-y-auto py-3 space-y-3 min-h-0 border-t border-white/5 my-2">
            <div className="flex items-center justify-between px-1 text-[11px] font-mono text-[#8E8E9A] uppercase tracking-wider">
              <span>Rooms Directory</span>
              <Link to="/rooms" className="hover:text-white">
                All
              </Link>
            </div>

            {roomsData && (
              <div className="space-y-1">
                {Object.values(roomsData)
                  .flat()
                  .slice(0, 7)
                  .map((room: any) => {
                    const isRoomActive =
                      activeRoomSlug === room.slug ||
                      location.pathname === `/rooms/${room.slug}`;

                    return (
                      <Link
                        key={room.id}
                        to={`/rooms/${room.slug}`}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                          isRoomActive
                            ? 'bg-white/10 text-white font-semibold'
                            : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.03]'
                        }`}
                      >
                        <span className="truncate">#{room.slug}</span>
                        {room.onlineCount > 0 && (
                          <span className="text-[10px] font-mono text-[#30D158]">
                            {room.onlineCount}
                          </span>
                        )}
                      </Link>
                    );
                  })}
              </div>
            )}
          </div>

          {/* Fixed User Card Block (Bottom) */}
          <div className="pt-3 border-t border-white/10 shrink-0">
            <Link
              to="/me"
              className="flex items-center justify-between p-2 rounded-xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.05] hover:border-white/10 transition-all group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar name={currentUser.handle} size="sm" />
                <div className="truncate text-left">
                  <div className="text-xs font-semibold text-white truncate group-hover:text-[#FF5A66] transition-colors">
                    @{currentUser.handle}
                  </div>
                  <div className="text-[10px] font-mono text-[#8E8E9A] uppercase">
                    {currentUser.role}
                  </div>
                </div>
              </div>
              <Icon icon={Shield} size={14} className="text-[#8E8E9A] group-hover:text-white shrink-0" />
            </Link>
          </div>
        </aside>

        {/* 2c. Primary Content Area (Route Pages) */}
        <main className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto bg-[#07070A] relative select-text">
          {children}
        </main>

        {/* 2d. Desktop Right Context Rail (1440px and up) - 320px wide */}
        <aside className="hidden 2xl:flex flex-col justify-between w-80 shrink-0 border-l border-white/10 p-4 h-full bg-[#07070A] z-10 select-none overflow-y-auto min-h-0">
          <div className="space-y-4">
            {/* Daily Prompt Widget */}
            {dailyPromptData?.prompt && (
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3 text-left">
                <div className="flex items-center gap-2 text-xs font-mono text-[#E5202F] font-bold">
                  <Icon icon={Sparkles} size={14} />
                  <span>CAMPUS PULSE PROMPT</span>
                </div>
                <p className="text-xs text-white font-medium leading-relaxed">
                  &ldquo;{dailyPromptData.prompt.promptText}&rdquo;
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-white/5 text-[11px] font-mono text-[#8E8E9A]">
                  <span>{dailyPromptData.prompt.responseCount} responses</span>
                  <Link
                    to="/home"
                    className="text-[#E5202F] hover:underline font-semibold"
                  >
                    Answer &rarr;
                  </Link>
                </div>
              </div>
            )}

            {/* Pinned Official Announcement */}
            {announcementData?.announcement && (
              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2 text-left">
                <div className="flex items-center gap-2 text-xs font-mono text-[#FFD60A] font-bold">
                  <Icon icon={Award} size={14} />
                  <span>OFFICIAL NOTICE</span>
                </div>
                <h4 className="text-xs font-semibold text-white">
                  {announcementData.announcement.title}
                </h4>
                <p className="text-xs text-[#8E8E9A] line-clamp-3 leading-relaxed">
                  {announcementData.announcement.body}
                </p>
              </div>
            )}

            {/* Campus Guidelines / Ethics Box */}
            <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2 text-left">
              <div className="text-xs font-mono text-[#8E8E9A] font-bold uppercase">
                Enclave Principles
              </div>
              <ul className="text-xs text-[#8E8E9A] space-y-1.5 list-disc list-inside">
                <li>Strict student anonymity</li>
                <li>Zero personal attacks or doxxing</li>
                <li>Roll numbers permanently scrubbed</li>
              </ul>
              <div className="pt-2">
                <Link
                  to="/rules"
                  className="text-xs font-mono text-[#FF5A66] hover:underline"
                >
                  Read Community Charter &rarr;
                </Link>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/5 text-[11px] font-mono text-[#8E8E9A] text-left">
            <div>AtriaFiles Campus Network</div>
            <div className="text-[#63636E]">Independent Student Platform</div>
          </div>
        </aside>
      </div>

      {/* -------------------------------------------------------------------
          Row 3: Mobile Bottom Navigation Bar (< 768px) - 56px height
         ------------------------------------------------------------------- */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden flex items-center justify-around h-14 bg-[#07070A]/95 border-t border-white/10 px-2 shrink-0 z-40 backdrop-blur-md"
      >
        <NavLink
          to="/home"
          aria-label="Home"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-12 h-12 rounded-xl transition-colors ${
              isActive ? 'text-[#FF5A66]' : 'text-[#8E8E9A]'
            }`
          }
        >
          <Icon icon={Home} size={20} />
          <span className="text-[9px] font-mono mt-0.5">Home</span>
        </NavLink>

        <NavLink
          to="/rooms"
          aria-label="Rooms"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-12 h-12 rounded-xl transition-colors ${
              isActive ? 'text-[#FF5A66]' : 'text-[#8E8E9A]'
            }`
          }
        >
          <Icon icon={MessageSquare} size={20} />
          <span className="text-[9px] font-mono mt-0.5">Rooms</span>
        </NavLink>

        {/* Floating Center Action Button */}
        <button
          type="button"
          aria-label="Create Post"
          onClick={openChoiceSheet}
          className="w-10 h-10 -mt-3 rounded-full bg-[#E5202F] text-white flex items-center justify-center shadow-[0_0_16px_rgba(229,32,47,0.5)] active:scale-95 transition-transform cursor-pointer"
        >
          <Icon icon={Plus} size={20} strokeWidth={2.5} />
        </button>

        <NavLink
          to="/confessions"
          aria-label="Confessions"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-12 h-12 rounded-xl transition-colors ${
              isActive ? 'text-[#FF5A66]' : 'text-[#8E8E9A]'
            }`
          }
        >
          <Icon icon={Flame} size={20} />
          <span className="text-[9px] font-mono mt-0.5">Secrets</span>
        </NavLink>

        <NavLink
          to="/me"
          aria-label="Profile"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-12 h-12 rounded-xl transition-colors ${
              isActive ? 'text-[#FF5A66]' : 'text-[#8E8E9A]'
            }`
          }
        >
          <Avatar name={currentUser.handle} size="xs" />
          <span className="text-[9px] font-mono mt-0.5">Me</span>
        </NavLink>
      </nav>

      {/* -------------------------------------------------------------------
          Global Overlays & Modals
         ------------------------------------------------------------------- */}
      {/* 1. Quick Switcher Command Palette */}
      <QuickSwitcherModal
        isOpen={isQuickSwitcherOpen}
        onClose={() => setIsQuickSwitcherOpen(false)}
      />

      {/* 2. Create Choice Action Sheet */}
      <SheetModal
        isOpen={isChoiceSheetOpen}
        onClose={() => setIsChoiceSheetOpen(false)}
        title="Create New Post"
      >
        <div className="grid grid-cols-1 gap-3 text-left">
          <button
            type="button"
            onClick={() => {
              setIsChoiceSheetOpen(false);
              navigate('/confessions');
              if (onOpenNewConfession) onOpenNewConfession();
            }}
            className="p-4 rounded-xl bg-white/[0.03] border border-white/10 hover:border-[#E5202F]/40 hover:bg-white/[0.06] transition-all flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-lg bg-[#E5202F]/20 text-[#E5202F] flex items-center justify-center group-hover:scale-105 transition-transform">
              <Icon icon={Flame} size={20} />
            </div>
            <div>
              <div className="text-sm font-semibold text-white">Post Anonymous Confession</div>
              <div className="text-xs text-[#8E8E9A]">100% untracked secret or campus tea</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsChoiceSheetOpen(false);
              navigate('/collab');
              if (onOpenNewCollab) onOpenNewCollab();
            }}
            className="p-4 rounded-xl bg-white/[0.03] border border-white/10 hover:border-white/20 hover:bg-white/[0.06] transition-all flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-lg bg-white/10 text-white flex items-center justify-center group-hover:scale-105 transition-transform">
              <Icon icon={Users} size={20} />
            </div>
            <div>
              <div className="text-sm font-semibold text-white">Post Project Collaboration</div>
              <div className="text-xs text-[#8E8E9A]">Find hackathon teammates &amp; build squads</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsChoiceSheetOpen(false);
              navigate('/rooms');
              if (onOpenProposeRoom) onOpenProposeRoom();
            }}
            className="p-4 rounded-xl bg-white/[0.03] border border-white/10 hover:border-white/20 hover:bg-white/[0.06] transition-all flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-lg bg-white/10 text-white flex items-center justify-center group-hover:scale-105 transition-transform">
              <Icon icon={Compass} size={20} />
            </div>
            <div>
              <div className="text-sm font-semibold text-white">Propose New Channel</div>
              <div className="text-xs text-[#8E8E9A]">Request a dedicated topic enclave</div>
            </div>
          </button>
        </div>
      </SheetModal>
    </div>
  );
};
