import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Sparkles, X, Image } from 'lucide-react';
import { Spinner } from '../ui/Spinner';

export interface GifPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectGif: (gif: { id: string; title: string; url: string; previewUrl?: string }) => void;
}

export const GifPicker: React.FC<GifPickerProps> = ({ isOpen, onClose, onSelectGif }) => {
  const [searchQuery, setSearchQuery] = useState('');

  const { data, isLoading } = useQuery<{
    ok: boolean;
    gifs: Array<{ id: string; title: string; url: string; previewUrl?: string }>;
    attribution?: string;
  }>({
    queryKey: ['gifs', searchQuery],
    queryFn: async () => {
      const endpoint = searchQuery.trim()
        ? `/api/media/gifs/search?q=${encodeURIComponent(searchQuery.trim())}`
        : `/api/media/gifs/trending`;
      const res = await fetch(endpoint, { credentials: 'include' });
      return res.json();
    },
    enabled: isOpen,
    staleTime: 60_000,
  });

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-label="GIF Selector"
      className="absolute bottom-16 left-2 sm:left-4 z-40 w-80 sm:w-96 max-h-96 rounded-2xl bg-[#0D0D14]/98 border border-white/20 shadow-2xl backdrop-blur-2xl flex flex-col overflow-hidden text-left select-none animate-in zoom-in-95 duration-150"
    >
      {/* Header with Search */}
      <div className="p-3 border-b border-white/10 flex items-center justify-between gap-2 bg-[#121218]">
        <div className="flex items-center gap-2 flex-1 bg-white/[0.04] border border-white/10 rounded-xl px-2.5 py-1.5 focus-within:border-[#E5202F]">
          <Search className="w-4 h-4 text-[#8E8E9A]" />
          <input
            type="text"
            placeholder="Search family-safe GIFs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
            className="w-full bg-transparent text-xs text-white placeholder-[#8E8E9A] outline-none font-sans"
          />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close GIF picker"
          className="p-1.5 text-[#8E8E9A] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Grid of GIFs */}
      <div className="flex-1 overflow-y-auto p-2.5 grid grid-cols-2 gap-2 min-h-60 max-h-72 custom-thin-scrollbar">
        {isLoading ? (
          <div className="col-span-2 flex items-center justify-center py-16">
            <Spinner size="md" />
          </div>
        ) : !data?.gifs || data.gifs.length === 0 ? (
          <div className="col-span-2 text-center py-12 text-xs text-[#8E8E9A]">
            No GIFs found. Try searching for something else.
          </div>
        ) : (
          data.gifs.map((gif) => (
            <button
              key={gif.id}
              type="button"
              onClick={() => {
                onSelectGif(gif);
                onClose();
              }}
              className="group relative rounded-xl overflow-hidden bg-black/40 border border-white/5 hover:border-[#E5202F]/60 transition-all cursor-pointer aspect-video flex items-center justify-center"
            >
              <img
                src={gif.previewUrl || gif.url}
                alt={gif.title}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
              />
            </button>
          ))
        )}
      </div>

      {/* Footer Attribution */}
      <div className="px-3 py-1.5 bg-[#07070A] border-t border-white/5 flex items-center justify-between text-[10px] text-[#63636E] font-sans">
        <span>Family-safe G/PG rated</span>
        <span className="font-semibold text-[#8E8E9A]">{data?.attribution || 'Powered by GIPHY'}</span>
      </div>
    </div>
  );
};
