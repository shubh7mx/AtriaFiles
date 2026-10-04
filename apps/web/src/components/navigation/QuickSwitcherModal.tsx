import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  MessageSquare,
  Flame,
  Users,
  Home,
  ShieldCheck,
  Settings,
  X,
} from 'lucide-react';
import { type GroupedRoomsResponse } from '@atrifiles/shared';

interface QuickSwitcherItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  icon: any;
  category: string;
}

export interface QuickSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickSwitcherModal: React.FC<QuickSwitcherModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch dynamic rooms from API
  const { data: roomsData } = useQuery<GroupedRoomsResponse>({
    queryKey: ['rooms', 'quick-switcher'],
    queryFn: async () => {
      const res = await fetch('/api/rooms', { credentials: 'include' });
      return res.json();
    },
    enabled: isOpen,
    staleTime: 60_000,
  });

  const STATIC_PAGES: QuickSwitcherItem[] = [
    {
      id: 'home',
      title: 'Home',
      subtitle: 'Campus daily pulse, announcements & top discussions',
      href: '/home',
      icon: Home,
      category: 'Pages',
    },
    {
      id: 'rooms',
      title: 'Rooms',
      subtitle: 'Browse all active campus channels and discussion hubs',
      href: '/rooms',
      icon: MessageSquare,
      category: 'Pages',
    },
    {
      id: 'confessions',
      title: 'Confessions',
      subtitle: 'Anonymous student submissions and campus stories',
      href: '/confessions',
      icon: Flame,
      category: 'Pages',
    },
    {
      id: 'collab',
      title: 'Collab',
      subtitle: 'Find teammates for hackathons, study & projects',
      href: '/collab',
      icon: Users,
      category: 'Pages',
    },
    {
      id: 'privacy',
      title: 'Privacy Center',
      subtitle: 'Verified privacy metrics & data controls',
      href: '/privacy-center',
      icon: ShieldCheck,
      category: 'Pages',
    },
    {
      id: 'settings',
      title: 'Settings',
      subtitle: 'Account preferences, privacy toggles & appearance',
      href: '/settings',
      icon: Settings,
      category: 'Pages',
    },
  ];

  const dynamicRooms: QuickSwitcherItem[] = React.useMemo(() => {
    if (!roomsData) return [];
    const all = Object.values(roomsData).flat();
    return all.map((r: any) => ({
      id: `room-${r.slug}`,
      title: r.name,
      subtitle: r.description || 'Campus conversation',
      href: `/rooms/${r.slug}`,
      icon: r.slug === 'brutal' ? Flame : MessageSquare,
      category: 'Rooms',
    }));
  }, [roomsData]);

  const allItems = [...STATIC_PAGES, ...dynamicRooms];

  const filteredItems = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q),
    );
  }, [allItems, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const handleSelect = (item: QuickSwitcherItem) => {
    onClose();
    navigate(item.href);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = filteredItems[selectedIndex];
      if (item) handleSelect(item);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick Switcher"
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 font-sans select-none animate-in fade-in duration-150"
    >
      <div className="fixed inset-0 bg-black/80 backdrop-blur-md" onClick={onClose} />

      <div className="relative w-full max-w-xl rounded-2xl bg-[#0D0D14] border border-white/20 shadow-2xl overflow-hidden z-10 flex flex-col max-h-[500px]">
        {/* Search Header */}
        <div className="p-3.5 border-b border-white/10 flex items-center gap-3 bg-[#121218]">
          <Search className="w-5 h-5 text-[#8E8E9A]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or jump to room..."
            className="w-full bg-transparent text-sm text-white placeholder-[#8E8E9A] outline-none font-sans"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#8E8E9A] hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-thin-scrollbar">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#8E8E9A]">
              No channels or pages matching "{query}".
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl transition-all text-left cursor-pointer ${
                    isSelected
                      ? 'bg-[#E5202F]/15 border border-[#E5202F]/30 text-white'
                      : 'hover:bg-white/[0.04] text-[#ECECF1]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`p-2 rounded-lg ${isSelected ? 'bg-[#E5202F]/20 text-[#FF5A66]' : 'bg-white/5 text-[#8E8E9A]'}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold block truncate">{item.title}</span>
                      <span className="text-[11px] text-[#8E8E9A] block truncate">{item.subtitle}</span>
                    </div>
                  </div>

                  <span className="text-[10px] font-mono text-[#8E8E9A] px-2 py-0.5 rounded bg-white/5 uppercase">
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Footer info */}
        <div className="px-4 py-2 border-t border-white/5 bg-[#07070A] flex items-center justify-between text-[11px] text-[#8E8E9A] font-mono">
          <span>Navigate with &uarr; &darr;</span>
          <span>Select with Enter</span>
        </div>
      </div>
    </div>
  );
};
