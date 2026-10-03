import React, { useState } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import {
  Home,
  MessageSquare,
  Flame,
  Plus,
  Users,
} from 'lucide-react';
import { SheetModal } from '../ui';

export const MobileFloatingNav: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isNewSheetOpen, setIsNewSheetOpen] = useState(false);

  const pathname = location.pathname;

  // Hide nav inside active rooms, message threads, settings, or admin panels
  const isInsideWorkspace =
    pathname.startsWith('/rooms/') ||
    pathname.startsWith('/messages/') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/u/');

  if (isInsideWorkspace) return null;

  const NAV_ITEMS = [
    { id: 'home', label: 'Home', path: '/home', icon: Home },
    { id: 'rooms', label: 'Rooms', path: '/rooms', icon: MessageSquare },
    { id: 'new', label: 'Post', path: '#new', icon: Plus, isAction: true },
    { id: 'confessions', label: 'Confess', path: '/confessions', icon: Flame },
    { id: 'collab', label: 'Collab', path: '/collab', icon: Users },
  ];

  return (
    <>
      <nav
        role="navigation"
        aria-label="Mobile Navigation Bar"
        className="fixed bottom-3 left-4 right-4 z-40 md:hidden max-w-md mx-auto h-[58px] rounded-[29px] bg-[#121218]/95 border border-white/20 shadow-2xl backdrop-blur-2xl flex items-center justify-around px-2 select-none"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.path || (item.path !== '/home' && pathname.startsWith(item.path));

          if (item.isAction) {
            return (
              <button
                key={item.id}
                type="button"
                aria-label="Create new post or confession"
                onClick={() => setIsNewSheetOpen(true)}
                className="w-10 h-10 rounded-full bg-[#E5202F] text-white flex items-center justify-center shadow-[0_0_16px_rgba(229,32,47,0.5)] hover:scale-105 active:scale-95 transition-all cursor-pointer -mt-1"
              >
                <Plus className="w-5 h-5" />
              </button>
            );
          }

          return (
            <Link
              key={item.id}
              to={item.path}
              className={`flex flex-col items-center justify-center min-w-[50px] py-1 transition-colors ${
                isActive ? 'text-[#E5202F]' : 'text-[#8E8E9A] hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-sans font-medium mt-0.5">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* New Post / Action Drawer */}
      <SheetModal
        isOpen={isNewSheetOpen}
        onClose={() => setIsNewSheetOpen(false)}
        title="Create on AtriaFiles"
      >
        <div className="space-y-3 text-left font-sans select-none">
          <button
            type="button"
            onClick={() => {
              setIsNewSheetOpen(false);
              navigate('/confessions');
            }}
            className="w-full p-4 rounded-2xl bg-white/[0.04] border border-white/10 hover:border-[#E5202F]/50 flex items-center gap-3 transition-all cursor-pointer text-left"
          >
            <div className="p-2 rounded-xl bg-[#E5202F]/15 text-[#E5202F]">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <span className="text-sm font-bold text-white block">Submit Anonymous Confession</span>
              <span className="text-xs text-[#8E8E9A] block mt-0.5">Unfiltered campus thoughts &amp; stories</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsNewSheetOpen(false);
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
    </>
  );
};
