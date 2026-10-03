import { useState } from 'react';
import { Download, Copy, Share2, Check } from 'lucide-react';
import {
  SheetModal,
  Button,
  Label,
  useToast,
} from './';

export interface ShareSheetProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'confession' | 'stats';
  id?: string;
  title?: string;
}

export function ShareSheet({ isOpen, onClose, type, id, title = 'Share Operative Dossier' }: ShareSheetProps) {
  const toast = useToast();
  const [template, setTemplate] = useState<'redacted' | 'dossier' | 'minimal'>('dossier');
  const [size, setSize] = useState<'4:5' | '1:1' | '9:16'>('4:5');
  const [showCounts] = useState(true);
  const [isCopied, setIsCopied] = useState(false);
  const [isRendering, setIsRendering] = useState(false);

  const previewUrl =
    type === 'confession'
      ? `/api/confessions/${id}/share.png?template=${template}&size=${size}&counts=${showCounts}`
      : `/api/me/stat-card.png?template=${template}&size=${size}`;

  /**
   * Fetches the SVG/PNG card from the server, renders to an offscreen HTML5 canvas,
   * and exports a crisp high-DPI PNG blob.
   */
  const renderPngBlob = async (): Promise<Blob> => {
    const res = await fetch(previewUrl);
    const svgText = await res.text();

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';

      // Dimensions based on aspect ratio
      const width = 1080;
      const height = size === '1:1' ? 1080 : size === '9:16' ? 1920 : 1350;

      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas context unavailable'));

        ctx.fillStyle = '#07070A';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Canvas toBlob failed'));
        }, 'image/png', 1.0);
      };

      img.onerror = () => reject(new Error('Image failed to load'));
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
    });
  };

  const handleDownload = async () => {
    setIsRendering(true);
    try {
      const blob = await renderPngBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `atria_${type}_dossier_${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('PNG Downloaded', 'Operative Dossier saved as PNG image.');
    } catch {
      toast.danger('Download Failed', 'Could not render PNG card.');
    } finally {
      setIsRendering(false);
    }
  };

  const handleCopyImage = async () => {
    setIsRendering(true);
    try {
      const blob = await renderPngBlob();
      if (navigator.clipboard && (window as any).ClipboardItem) {
        await navigator.clipboard.write([
          new (window as any).ClipboardItem({ 'image/png': blob }),
        ]);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
        toast.success('PNG Copied', 'Dossier PNG copied to clipboard.');
      } else {
        await handleDownload();
      }
    } catch {
      await handleDownload();
    } finally {
      setIsRendering(false);
    }
  };

  const handleNativeShare = async () => {
    setIsRendering(true);
    try {
      const blob = await renderPngBlob();
      const file = new File([blob], `atria_${type}_dossier.png`, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'AtriaFiles Operative Dossier',
          text: 'Verified encrypted dossier from AtriaFiles.',
          files: [file],
        });
      } else if (navigator.share) {
        await navigator.share({
          title: 'AtriaFiles Operative Dossier',
          text: 'Verified encrypted dossier from AtriaFiles.',
          url: window.location.origin,
        });
      } else {
        await handleDownload();
      }
    } catch {
      // User cancelled
    } finally {
      setIsRendering(false);
    }
  };

  return (
    <SheetModal isOpen={isOpen} onClose={onClose} title={title}>
      <div className="p-4 sm:p-6 flex flex-col gap-6 max-w-xl mx-auto font-sans">
        {/* Safety disclaimer */}
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs font-mono text-[#8E8E9A]">
          Once you share a PNG card, anyone can see it. It contains only your pseudonym handle and verified metrics.
        </div>

        {/* Live Card Preview Box */}
        <div className="w-full flex items-center justify-center p-4 rounded-2xl bg-black/60 border border-white/10 overflow-hidden min-h-[260px]">
          <img
            src={previewUrl}
            alt="Card Preview"
            className="max-h-[320px] w-auto rounded-xl object-contain shadow-2xl"
          />
        </div>

        {/* Controls: Template & Aspect Ratio */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label variant="section">CARD TEMPLATE</Label>
            <div className="grid grid-cols-3 gap-1.5 bg-white/[0.03] p-1 rounded-xl border border-white/10">
              {(['dossier', 'redacted', 'minimal'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTemplate(t)}
                  className={`py-1.5 text-xs font-mono capitalize rounded-lg transition-all cursor-pointer ${
                    template === t ? 'bg-[#E5202F] text-white font-bold' : 'text-[#8E8E9A] hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label variant="section">ASPECT RATIO</Label>
            <div className="grid grid-cols-3 gap-1.5 bg-white/[0.03] p-1 rounded-xl border border-white/10">
              {(['4:5', '1:1', '9:16'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  className={`py-1.5 text-xs font-mono rounded-lg transition-all cursor-pointer ${
                    size === s ? 'bg-white/20 text-white font-bold' : 'text-[#8E8E9A] hover:text-white'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Action Buttons: Save PNG, Copy Image, Share */}
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2 border-t border-white/10">
          <Button
            variant="primary"
            size="md"
            leftIcon={<Download className="w-4 h-4" />}
            isLoading={isRendering}
            onClick={handleDownload}
            className="w-full sm:flex-1 shadow-[0_0_16px_rgba(229,32,47,0.35)]"
          >
            Save PNG Image
          </Button>

          <Button
            variant="secondary"
            size="md"
            leftIcon={isCopied ? <Check className="w-4 h-4 text-[#30D158]" /> : <Copy className="w-4 h-4" />}
            isLoading={isRendering}
            onClick={handleCopyImage}
            className="w-full sm:flex-1"
          >
            {isCopied ? 'Copied PNG!' : 'Copy Image'}
          </Button>

          <Button
            variant="secondary"
            size="md"
            leftIcon={<Share2 className="w-4 h-4" />}
            isLoading={isRendering}
            onClick={handleNativeShare}
            className="w-full sm:w-auto"
          >
            Share
          </Button>
        </div>
      </div>
    </SheetModal>
  );
}
