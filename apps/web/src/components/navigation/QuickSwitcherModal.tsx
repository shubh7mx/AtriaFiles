import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  MessageSquare,
  Flame,
  Briefcase,
  Layers,
  Sparkles,
  Lock,
  PlusCircle,
  X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { type GroupedRoomsResponse } from '@atrifiles/shared';

interface QuickSwitcherItem {
  type: 'room' | 'page' | 'action';
  title: string;
  subtitle?: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  tag?: string;
}

const STATIC_ITEMS: QuickSwitcherItem[] = [
  {
    type: 'page',
    title: 'Home & Activity Stream',
    subtitle: 'Recent discussions and activity across campus',
    href: '/home',
    icon: Sparkles,
    tag: 'Pages',
  },
  {
    type: 'page',
    title: 'Campus Rooms',
    subtitle: 'Browse all public and cohort discussion enclaves',
    href: '/rooms',
    icon: Layers,
    tag: 'Pages',
  },
  {
    type: 'page',
    title: 'Confessions Stream',
    subtitle: '100% anonymous campus secrets and stories',
    href: '/confessions',
    icon: Flame,
    tag: 'Pages',
  },
  {
    type: 'page',
    title: 'Project Collab',
    subtitle: 'Find teammates for hackathons and projects',
    href: '/collab',
    icon: Briefcase,
    tag: 'Pages',
  },
  {
    type: 'page',
    title: 'Direct Messages',
    subtitle: 'Private pseudonymous conversations',
    href: '/dm',
    icon: Lock,
    tag: 'Pages',
  },
  {
    type: 'action',
    title: 'Propose New Channel',
    subtitle: 'Request a dedicated room for your interest or cohort',
    href: '/rooms/propose',
    icon: PlusCircle,
    tag: 'Actions',
  },
];

export interface QuickSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickSwitcherModal: React.FC<QuickSwitcherModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch dynamic rooms
  const { data: roomsData } = useQuery<GroupedRoomsResponse>({
    queryKey: ['rooms', 'grouped'],
    queryFn: async () => {
      const res = await fetch('/api/rooms', { credentials: 'include' });
      return res.json();
    },
    enabled: isOpen,
  });

  // Extract all rooms into flat list
  const dynamicRooms: QuickSwitcherItem[] = React.useMemo(() => {
    if (!roomsData) return [];
    const all = Object.values(roomsData).flat();
    return all.map((r: any) => ({
      type: 'room',
      title: `#${r.slug || r.name}`,
      subtitle: r.description || 'Channel conversation',
      href: `/rooms/${r.slug || r.name}`,
      icon: MessageSquare,
      tag: 'Rooms',
    }));
  }, [roomsData]);

  const allItems = [...dynamicRooms, ...STATIC_ITEMS];

  const filteredItems = React.useMemo(() => {
    if (!query.trim()) return STATIC_ITEMS;
    const lower = query.toLowerCase().trim();
    return allItems.filter(
      (item) =>
        item.title.toLowerCase().includes(lower) ||
        (item.subtitle && item.subtitle.toLowerCase().includes(lower)),
    );
  }, [allItems, query]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Keyboard navigation: Escape, ArrowUp, ArrowDown, Enter
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const selected = filteredItems[selectedIndex];
        if (selected) {
          navigate(selected.href);
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredItems, selectedIndex, navigate, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick channel and navigation switcher"
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 select-none"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/80 backdrop-blur-md animate-in fade-in duration-100"
      />

      {/* Modal Container */}
      <div className="relative z-10 w-full max-w-xl bg-[#0D0D12] border border-white/10 rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.9)] overflow-hidden animate-in zoom-in-95 fade-in duration-120">
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10 bg-white/[0.02]">
          <Search className="w-4 h-4 text-[#8E8E9A] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search channels, confessions, pages... (↑↓ to navigate)"
            className="flex-1 bg-transparent border-0 text-sm text-white placeholder-[#8E8E9A] outline-none ring-0 focus:outline-none focus:ring-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 text-[#8E8E9A] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-white/10 text-xs font-mono text-[#8E8E9A]">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#8E8E9A] font-mono">
              No matching rooms or pages found.
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              const IconComp = item.icon;

              return (
                <div
                  key={item.href + item.title}
                  onClick={() => {
                    navigate(item.href);
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-white/[0.08] text-white'
                      : 'text-[#8E8E9A] hover:text-white hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-1.5 rounded-lg ${
                        isSelected ? 'bg-white/10 text-white' : 'bg-white/5 text-[#8E8E9A]'
                      }`}
                    >
                      <IconComp className="w-4 h-4" />
                    </div>
                    <div className="truncate text-left">
                      <div className="text-xs font-semibold text-white truncate">
                        {item.title}
                      </div>
                      {item.subtitle && (
                        <div className="text-[11px] text-[#8E8E9A] truncate">
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </div>

                  <span className="text-[10px] font-mono font-medium text-[#8E8E9A] uppercase px-1.5 py-0.5 rounded bg-white/5 shrink-0 ml-2">
                    {item.tag}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Footer info */}
        <div className="px-4 py-2 bg-black/40 border-t border-white/5 flex items-center justify-between text-[11px] font-mono text-[#8E8E9A]">
          <div className="flex items-center gap-2">
            <span>Navigate with ↑ and ↓</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span>Press Enter to open</span>
          </div>
        </div>
      </div>
    </div>
  );
};
