import { useLocation, Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Plus,
  X,
  MessageSquare,
  Flame,
  ShieldCheck,
  Settings,
  LogOut,
  Users,
} from 'lucide-react';
import { Avatar, Badge } from '../components/ui';
import { useAuth } from '../lib/auth';
import { PRIMARY_NAV_ITEMS } from './registry';
import { useQuery } from '@tanstack/react-query';
import { type GroupedRoomsResponse, type CollabPostDto } from '@atrifiles/shared';

export interface NavigationContentProps {
  variant: 'sidebar' | 'rail' | 'drawer';
  onCloseDrawer?: () => void;
  onOpenNewModal?: () => void;
}

export const NavigationContent: React.FC<NavigationContentProps> = ({
  variant,
  onCloseDrawer,
  onOpenNewModal,
}) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const pathname = location.pathname;

  // Query accessible chat rooms for the compact list
  const { data: groupedRooms } = useQuery<GroupedRoomsResponse>({
    queryKey: ['rooms', 'navigation-list'],
    queryFn: async () => {
      const res = await fetch('/api/rooms', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch rooms');
      return res.json();
    },
    staleTime: 60_000,
  });

  // Query collab projects to find joined/created squad workspaces
  const { data: collabData } = useQuery<{ ok: boolean; posts: CollabPostDto[] }>({
    queryKey: ['collab', 'my-squads-nav'],
    queryFn: async () => {
      const res = await fetch('/api/collab/posts', { credentials: 'include' });
      if (!res.ok) return { ok: true, posts: [] };
      return res.json();
    },
    staleTime: 30_000,
  });

  // Query live online presence across rooms
  const { data: presenceData } = useQuery<{ ok: boolean; totalOnline: number }>({
    queryKey: ['rooms', 'presence-nav'],
    queryFn: async () => {
      const res = await fetch('/api/rooms/presence');
      if (!res.ok) return { ok: true, totalOnline: 1 };
      return res.json();
    },
    refetchInterval: 15_000,
  });

  // Query incoming DM pair requests badge count
  const { data: pairsIncomingData } = useQuery<{ ok: boolean; incoming: any[] }>({
    queryKey: ['pairs', 'incoming-badge-nav'],
    queryFn: async () => {
      const res = await fetch('/api/pairs/incoming', { credentials: 'include' });
      if (!res.ok) return { ok: true, incoming: [] };
      return res.json();
    },
    enabled: !!user,
    refetchInterval: 15_000,
  });

  const totalOnlineCount = presenceData?.totalOnline ?? 1;
  const pendingIncomingDmCount = pairsIncomingData?.incoming?.length ?? 0;

  const mySquads = (collabData?.posts || []).filter((p) => (p.isCreator || p.isMember) && Boolean(p.threadRoomSlug));

  const chatRooms = [
    ...(groupedRooms?.social || []),
    ...(groupedRooms?.campus || []),
    ...(groupedRooms?.requested || []),
  ].filter((r) => r.type === 'chat' || r.type === 'feedback');

  const handleLogout = async () => {
    if (onCloseDrawer) onCloseDrawer();
    await logout();
    navigate('/login');
  };

  const handleLinkClick = () => {
    if (onCloseDrawer) onCloseDrawer();
  };

  const currentUser = user || {
    handle: 'GuestStudent',
    role: 'member' as const,
  };

  // ---------------------------------------------------------------------------
  // 1. TABLET ICON RAIL (72px)
  // ---------------------------------------------------------------------------
  if (variant === 'rail') {
    return (
      <div className="flex flex-col justify-between items-center w-full h-full py-4 px-2 select-none font-sans">
        <div className="flex flex-col items-center gap-4 w-full">
          <Link to="/home" title="AtriaFiles" aria-label="Home">
            <img
              src="/logo.svg"
              alt="AtriaFiles Logo"
              className="w-8 h-8 object-contain drop-shadow-[0_0_8px_rgba(229,32,47,0.4)] hover:scale-105 transition-transform"
            />
          </Link>

          <div className="w-8 h-[1px] bg-white/10 my-1" />

          <nav className="flex flex-col items-center gap-2 w-full">
            {PRIMARY_NAV_ITEMS.filter((item) => item.route && item.placement.includes('rail')).map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.route || (item.route !== '/home' && pathname.startsWith(item.route!));
              const isRooms = item.id === 'rooms';
              const isMessages = item.id === 'messages';

              return (
                <NavLink
                  key={item.id}
                  to={item.route!}
                  title={item.label}
                  aria-label={item.label}
                  className={`w-10 h-10 rounded-xl transition-all flex items-center justify-center relative ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30 shadow-[0_0_12px_rgba(229,32,47,0.2)]'
                      : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {isRooms && (
                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#30D158] border border-[#07070A]" title={`${totalOnlineCount} online`} />
                  )}
                  {isMessages && pendingIncomingDmCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#E5202F] text-white text-[9px] font-mono font-bold flex items-center justify-center shadow-[0_0_8px_rgba(229,32,47,0.6)]">
                      {pendingIncomingDmCount}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute -left-2 top-2 bottom-2 w-1 bg-[#E5202F] rounded-r-full" />
                  )}
                </NavLink>
              );
            })}

            {onOpenNewModal && (
              <button
                type="button"
                title="New Post"
                aria-label="New Post"
                onClick={onOpenNewModal}
                className="w-10 h-10 rounded-full bg-[#E5202F] text-white flex items-center justify-center shadow-[0_0_14px_rgba(229,32,47,0.4)] hover:bg-[#FF3B47] transition-all cursor-pointer mt-1"
              >
                <Plus className="w-5 h-5" strokeWidth={2.5} />
              </button>
            )}
          </nav>
        </div>

        {/* Bottom Rail Icons */}
        <div className="pt-2 flex flex-col items-center gap-3 w-full">
          <NavLink
            to="/privacy-center"
            title="Privacy Center"
            aria-label="Privacy Center"
            className="p-2 text-[#8E8E9A] hover:text-white rounded-xl hover:bg-white/5 transition-colors"
          >
            <ShieldCheck className="w-5 h-5" />
          </NavLink>

          <NavLink
            to="/settings"
            title="Settings"
            aria-label="Settings"
            className="p-2 text-[#8E8E9A] hover:text-white rounded-xl hover:bg-white/5 transition-colors"
          >
            <Settings className="w-5 h-5" />
          </NavLink>

          <Link to="/me" title={currentUser.handle} aria-label="Profile">
            <Avatar name={currentUser.handle} size="sm" />
          </Link>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. FULL DESKTOP SIDEBAR (280px) & MOBILE DRAWER
  // ---------------------------------------------------------------------------
  return (
    <div className="flex flex-col justify-between w-full h-full p-4 select-none font-sans overflow-y-auto custom-thin-scrollbar">
      {/* Top Header & Navigation Group */}
      <div className="space-y-4">
        {/* Top bar: Brand + Close/Actions */}
        <div className="flex items-center justify-between px-1">
          <Link to="/home" onClick={handleLinkClick} className="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
            <img
              src="/logo.svg"
              alt="AtriaFiles Logo"
              className="w-7 h-7 object-contain drop-shadow-[0_0_8px_rgba(229,32,47,0.3)]"
            />
            <span className="font-bold text-base tracking-tight text-white">
              AtriaFiles<span className="text-[#E5202F]">_</span>
            </span>
          </Link>

          {variant === 'drawer' && onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close navigation drawer"
              className="p-1.5 rounded-lg text-[#8E8E9A] hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Primary Navigation List */}
        <nav className="space-y-1">
          {PRIMARY_NAV_ITEMS.filter((item) => item.route && item.placement.includes(variant)).map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.route || (item.route !== '/home' && pathname.startsWith(item.route!));
            const isCollab = item.id === 'collab';

            return (
              <NavLink
                key={item.id}
                to={item.route!}
                onClick={handleLinkClick}
                className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-[#FF3B47]/10 text-[#FF5A66] border border-[#FF3B47]/25 shadow-[0_0_16px_rgba(255,59,71,0.08)] font-semibold'
                    : 'text-[#ECECF1] hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </div>
                {item.id === 'rooms' && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#30D158]/15 text-[#30D158] border border-[#30D158]/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#30D158] animate-pulse" />
                    {totalOnlineCount} online
                  </span>
                )}
                {item.id === 'messages' && pendingIncomingDmCount > 0 && (
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-[#E5202F] text-white animate-pulse">
                    {pendingIncomingDmCount}
                  </span>
                )}
                {isCollab && mySquads.length > 0 && (
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-[#FF3B47]/20 border border-[#FF3B47]/35 text-[#FF5A66]">
                    {mySquads.length}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* New Post Button */}
        {onOpenNewModal && (
          <button
            type="button"
            onClick={() => {
              if (onCloseDrawer) onCloseDrawer();
              onOpenNewModal();
            }}
            className="w-full min-h-[38px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF3B47]/25 to-[#FF3B47]/15 hover:from-[#FF3B47]/35 hover:to-[#FF3B47]/25 border border-[#FF3B47]/40 text-white text-xs font-bold font-sans flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(255,59,71,0.15)] transition-all cursor-pointer active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 text-[#FF5A66]" strokeWidth={2.5} />
            <span>New</span>
          </button>
        )}

        {/* Squad Workspaces (My Joined / Created Projects) */}
        {mySquads.length > 0 && (
          <div className="pt-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#FF5A66] px-3 mb-1.5 font-mono flex items-center justify-between">
              <span>My Squads</span>
              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-[#FF3B47]/20 text-[#FF5A66] font-bold">
                {mySquads.length}
              </span>
            </div>
            <div className="space-y-0.5">
              {mySquads.map((squad) => {
                const roomSlug = squad.threadRoomSlug;
                if (!roomSlug) return null;
                const isSquadActive = pathname === `/rooms/${roomSlug}`;

                return (
                  <NavLink
                    key={squad.id}
                    to={`/rooms/${roomSlug}`}
                    onClick={handleLinkClick}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs transition-all ${
                      isSquadActive
                        ? 'bg-[#FF3B47]/15 text-[#FF5A66] font-semibold border border-[#FF3B47]/30'
                        : 'text-[#ECECF1] hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 truncate">
                      <Users className="w-3.5 h-3.5 text-[#FF5A66] shrink-0" />
                      <span className="truncate">{squad.title}</span>
                    </div>
                    <span className="text-[10px] text-[#30D158] font-mono shrink-0 ml-1">Chat</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        )}

        {/* Compact Rooms Section */}
        {chatRooms.length > 0 && (
          <div className="pt-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E8E9A] px-3 mb-1.5 font-mono flex items-center justify-between">
              <span>Rooms</span>
              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-[#30D158]/15 border border-[#30D158]/30 text-[#30D158] font-bold">
                {totalOnlineCount} online
              </span>
            </div>
            <div className="space-y-0.5">
              {chatRooms.map((room) => {
                const isRoomActive = pathname === `/rooms/${room.slug}`;
                const Icon = room.slug === 'brutal' ? Flame : MessageSquare;

                return (
                  <NavLink
                    key={room.id}
                    to={`/rooms/${room.slug}`}
                    onClick={handleLinkClick}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs transition-all ${
                      isRoomActive
                        ? 'bg-white/10 text-white font-semibold'
                        : 'text-[#8E8E9A] hover:text-[#ECECF1] hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 truncate">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{room.name}</span>
                    </div>
                    {room.unreadCount ? (
                      <span className="w-2 h-2 rounded-full bg-[#E5202F] shrink-0" />
                    ) : null}
                  </NavLink>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer Settings & Profile Card */}
      <div className="pt-4 border-t border-white/10 space-y-2 mt-4 shrink-0">
        <NavLink
          to="/privacy-center"
          onClick={handleLinkClick}
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs text-[#8E8E9A] hover:text-white hover:bg-white/5 transition-colors"
        >
          <ShieldCheck className="w-4 h-4 text-[#30D158]" />
          <span>Privacy Center</span>
        </NavLink>

        <NavLink
          to="/settings"
          onClick={handleLinkClick}
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs text-[#8E8E9A] hover:text-white hover:bg-white/5 transition-colors"
        >
          <Settings className="w-4 h-4" />
          <span>Settings</span>
        </NavLink>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs text-[#8E8E9A] hover:text-[#FF5A66] hover:bg-white/5 transition-colors text-left cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>

        {/* Profile Card */}
        <Link
          to="/me"
          onClick={handleLinkClick}
          className="flex items-center gap-2.5 p-2 rounded-2xl bg-white/[0.03] border border-white/5 hover:border-white/20 transition-all mt-2 group"
        >
          <Avatar name={currentUser.handle} size="sm" />
          <div className="min-w-0 flex-1 text-left">
            <span className="text-xs font-bold text-white block truncate group-hover:text-[#FF5A66]">
              @{currentUser.handle}
            </span>
            <Badge variant="accent" size="sm" className="mt-0.5 capitalize">
              {currentUser.role}
            </Badge>
          </div>
        </Link>
      </div>
    </div>
  );
};
