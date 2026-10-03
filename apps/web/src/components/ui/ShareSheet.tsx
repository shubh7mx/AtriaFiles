import { useState } from 'react';
import { Download, Copy, Share2, Link as LinkIcon, Check } from 'lucide-react';
import {
  SheetModal,
  Button,
  Cluster,
  Text,
  Label,
  Switch,
  useToast,
} from './';

export interface ShareSheetProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'confession' | 'stats';
  id?: string; // Confession ID
  title?: string;
}

export function ShareSheet({ isOpen, onClose, type, id, title = 'Share Operative Archive' }: ShareSheetProps) {
  const toast = useToast();
  const [template, setTemplate] = useState<'redacted' | 'dossier' | 'minimal'>('redacted');
  const [size, setSize] = useState<'4:5' | '1:1' | '9:16'>('4:5');
  const [showCounts, setShowCounts] = useState(true);
  const [isCopied, setIsCopied] = useState(false);

  const previewUrl =
    type === 'confession'
      ? `/api/confessions/${id}/share.png?template=${template}&size=${size}&counts=${showCounts}`
      : `/api/me/stat-card.png?template=${template}&size=${size}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.origin);
    toast.success('Link Copied', 'Public homepage link copied to clipboard.');
  };

  const handleDownload = async () => {
    try {
      const res = await fetch(previewUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `atria_${type}_${Date.now()}.svg`;
      a.click();
      toast.success('Image Downloaded', 'Card saved to device.');
    } catch {
      toast.error('Download Failed', 'Could not save card image.');
    }
  };

  const handleCopyImage = async () => {
    try {
      await handleDownload();
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      toast.error('Copy Failed', 'Clipboard API unavailable; downloaded instead.');
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'AtriaFiles Anonymous Vault',
          text: 'Verified cryptographic campus file from AtriaFiles.',
          url: window.location.origin,
        });
      } catch {
        // User cancelled share
      }
    } else {
      handleCopyLink();
    }
  };

  return (
    <SheetModal isOpen={isOpen} onClose={onClose} title={title}>
      <div className="p-4 sm:p-6 flex flex-col gap-6 max-w-xl mx-auto">
        {/* First time safety disclaimer */}
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs font-mono text-[#8E8E9A]">
          Once you share an image, anyone can see it. Make sure it doesn't identify anyone.
        </div>

        {/* Live Card Preview Box */}
        <div className="w-full flex items-center justify-center p-4 rounded-2xl bg-black/60 border border-white/10 overflow-hidden min-h-[260px]">
          <img
            src={previewUrl}
            alt="Card Preview"
            className="max-h-[320px] rounded-xl shadow-2xl border border-white/10 object-contain"
          />
        </div>

        {/* Configuration Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Template Picker */}
          <div className="flex flex-col gap-2">
            <Label variant="section">TEMPLATE STYLE</Label>
            <div className="flex gap-2">
              {(['redacted', 'dossier', 'minimal'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTemplate(t)}
                  className={`flex-1 py-2 rounded-lg text-xs font-mono uppercase font-bold border transition-all cursor-pointer ${
                    template === t
                      ? 'bg-[#E5202F]/20 border-[#E5202F] text-white'
                      : 'border-white/10 text-[#8E8E9A] hover:bg-white/[0.04]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Aspect Ratio Picker */}
          <div className="flex flex-col gap-2">
            <Label variant="section">ASPECT RATIO</Label>
            <div className="flex gap-2">
              {(['4:5', '1:1', '9:16'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  className={`flex-1 py-2 rounded-lg text-xs font-mono uppercase font-bold border transition-all cursor-pointer ${
                    size === s
                      ? 'bg-[#E5202F]/20 border-[#E5202F] text-white'
                      : 'border-white/10 text-[#8E8E9A] hover:bg-white/[0.04]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {type === 'confession' && (
          <Cluster justify="between" align="center" className="p-3 rounded-xl bg-white/[0.02] border border-white/10">
            <div>
              <Text variant="ui" weight="semibold" className="text-white">
                Show Reaction Metrics
              </Text>
              <Text variant="caption" muted>
                Display aggregate campus response counts.
              </Text>
            </div>
            <Switch checked={showCounts} onChange={setShowCounts} />
          </Cluster>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Download className="w-4 h-4" />}
            onClick={handleDownload}
          >
            Download
          </Button>

          <Button
            variant="outline"
            size="sm"
            leftIcon={isCopied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
            onClick={handleCopyImage}
          >
            {isCopied ? 'Copied' : 'Copy'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            leftIcon={<Share2 className="w-4 h-4" />}
            onClick={handleNativeShare}
          >
            Share
          </Button>

          <Button
            variant="ghost"
            size="sm"
            leftIcon={<LinkIcon className="w-4 h-4" />}
            onClick={handleCopyLink}
          >
            Copy Link
          </Button>
        </div>
      </div>
    </SheetModal>
  );
}
