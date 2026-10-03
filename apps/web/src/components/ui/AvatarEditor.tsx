import React, { useState, useMemo } from 'react';
import {
  type AvatarConfig,
  AVATAR_VARIANTS,
  AVATAR_PALETTES,
  isVariantUnlocked,
  isPaletteUnlocked,
  UserAvatar,
} from '@atrifiles/shared';
import { Button } from './Button';
import { Sparkles, Shuffle, Lock, Check } from 'lucide-react';
import { useToast } from './Toast';

export interface AvatarEditorProps {
  initialConfig?: AvatarConfig | null;
  handle: string;
  tier?: string;
  karma?: number;
  streak?: number;
  badges?: string[];
  onSave?: (config: AvatarConfig) => Promise<void> | void;
  onCancel?: () => void;
  isLoading?: boolean;
}

function generateRandomSeed(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 12; i++) {
    s += chars[Math.floor(Math.random() * chars.length)];
  }
  return s;
}

export const AvatarEditor: React.FC<AvatarEditorProps> = ({
  initialConfig,
  handle,
  tier = 'Unlisted',
  karma = 0,
  streak = 1,
  badges = [],
  onSave,
  onCancel,
  isLoading = false,
}) => {
  const toast = useToast();

  const unlockContext = useMemo(
    () => ({ karma, currentStreak: streak, badges }),
    [karma, streak, badges],
  );

  const [currentConfig, setCurrentConfig] = useState<AvatarConfig>(() => ({
    v: 2,
    variant: initialConfig?.variant || 'beam',
    palette: initialConfig?.palette || 'underground',
    seed: initialConfig?.seed || generateRandomSeed(),
  }));

  const [isSpinning, setIsSpinning] = useState(false);

  // Shuffle seed only (retains variant & palette)
  const handleShuffleSeed = () => {
    setIsSpinning(true);
    setCurrentConfig((prev) => ({
      ...prev,
      seed: generateRandomSeed(),
    }));
    setTimeout(() => setIsSpinning(false), 300);
  };

  // Randomize all (Free variants and palettes only)
  const handleRandomizeFree = () => {
    const freeVariants = AVATAR_VARIANTS.filter((v) => isVariantUnlocked(v, unlockContext));
    const freePalettes = AVATAR_PALETTES.filter((p) => isPaletteUnlocked(p, unlockContext));

    const randV = freeVariants[Math.floor(Math.random() * freeVariants.length)]!.id;
    const randP = freePalettes[Math.floor(Math.random() * freePalettes.length)]!.id;

    setIsSpinning(true);
    setCurrentConfig({
      v: 2,
      variant: randV,
      palette: randP,
      seed: generateRandomSeed(),
    });
    setTimeout(() => setIsSpinning(false), 300);
  };

  const isDirty = useMemo(() => {
    if (!initialConfig) return true;
    return (
      initialConfig.variant !== currentConfig.variant ||
      initialConfig.palette !== currentConfig.palette ||
      initialConfig.seed !== currentConfig.seed
    );
  }, [initialConfig, currentConfig]);

  const handleSave = async () => {
    if (!onSave) return;
    try {
      await onSave(currentConfig);
    } catch {
      toast.error('Save Failed', 'Could not save avatar configuration.');
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-xl mx-auto w-full">
      {/* 1. Large Live Preview with Tier Frame */}
      <div className="p-6 rounded-2xl bg-black/60 border border-white/10 flex flex-col items-center justify-center gap-4 relative">
        <div
          className={`transition-all duration-300 ${
            isSpinning ? 'scale-90 blur-[2px] rotate-12' : 'scale-100 blur-0 rotate-0'
          }`}
        >
          <UserAvatar
            config={currentConfig}
            size={128}
            tier={tier}
            handle={handle}
          />
        </div>

        <div className="flex flex-col items-center gap-1">
          <span className="type-ui font-mono font-bold text-white">@{handle}</span>
          <span className="type-caption text-[#8E8E9A] font-mono">
            {currentConfig.variant.toUpperCase()} // {currentConfig.palette.toUpperCase()}
          </span>
        </div>

        <div className="flex items-center gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Shuffle className="w-3.5 h-3.5" />}
            onClick={handleShuffleSeed}
          >
            Shuffle Seed
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Sparkles className="w-3.5 h-3.5" />}
            onClick={handleRandomizeFree}
          >
            Randomize Free
          </Button>
        </div>
      </div>

      {/* 2. Variant Selector (6 Thumbnails) */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-mono uppercase tracking-wider text-[#8E8E9A] font-bold">
          AVATAR ALGORITHM
        </span>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {AVATAR_VARIANTS.map((v) => {
            const isUnlocked = isVariantUnlocked(v, unlockContext);
            const isSelected = currentConfig.variant === v.id;

            return (
              <button
                key={v.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => isUnlocked && setCurrentConfig((p) => ({ ...p, variant: v.id }))}
                className={`p-2 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#E5202F]/15 border-[#E5202F] text-white shadow-[0_0_12px_rgba(229,32,47,0.3)]'
                    : isUnlocked
                      ? 'bg-white/[0.02] border-white/10 hover:bg-white/[0.06] text-[#8E8E9A]'
                      : 'bg-black/40 border-white/5 opacity-40 cursor-not-allowed text-[#8E8E9A]/50'
                }`}
              >
                <div className="relative">
                  <UserAvatar
                    config={{ ...currentConfig, variant: v.id }}
                    size={32}
                    handle={handle}
                  />
                  {!isUnlocked && (
                    <div className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center">
                      <Lock className="w-3.5 h-3.5 text-white/80" />
                    </div>
                  )}
                </div>
                <span className="text-[11px] font-mono capitalize">{v.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Palette Selector (16 Swatches) */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-mono uppercase tracking-wider text-[#8E8E9A] font-bold">
          TERMINAL COLOR PALETTES (16)
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-56 overflow-y-auto custom-thin-scrollbar pr-1">
          {AVATAR_PALETTES.map((p) => {
            const isUnlocked = isPaletteUnlocked(p, unlockContext);
            const isSelected = currentConfig.palette === p.id;

            return (
              <button
                key={p.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => isUnlocked && setCurrentConfig((prev) => ({ ...prev, palette: p.id }))}
                className={`p-2.5 rounded-xl border flex flex-col gap-1.5 transition-all text-left cursor-pointer ${
                  isSelected
                    ? 'bg-[#E5202F]/15 border-[#E5202F] text-white'
                    : isUnlocked
                      ? 'bg-white/[0.02] border-white/10 hover:bg-white/[0.04] text-[#8E8E9A]'
                      : 'bg-black/40 border-white/5 opacity-40 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono font-bold">
                  <span className="truncate">{p.name}</span>
                  {!isUnlocked ? (
                    <Lock className="w-3 h-3 text-[#FFD60A]" />
                  ) : (
                    isSelected && <Check className="w-3 h-3 text-[#E5202F]" />
                  )}
                </div>

                {/* 5-Color Swatch Strip */}
                <div className="flex h-3 rounded overflow-hidden border border-white/10">
                  {p.colors.map((c, idx) => (
                    <div key={idx} className="flex-1" style={{ backgroundColor: c }} />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Action Controls */}
      <div className="flex items-center justify-between pt-4 border-t border-white/10">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            if (initialConfig) setCurrentConfig(initialConfig);
            if (onCancel) onCancel();
          }}
        >
          Cancel
        </Button>

        <Button
          variant="primary"
          size="sm"
          disabled={!isDirty}
          isLoading={isLoading}
          onClick={handleSave}
        >
          Save Avatar
        </Button>
      </div>
    </div>
  );
};
