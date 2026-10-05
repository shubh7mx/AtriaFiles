import { useState, useEffect } from 'react';
import { Download, Copy, Share2, Check, RefreshCw } from 'lucide-react';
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

export function ShareSheet({ isOpen, onClose, type, id, title }: ShareSheetProps) {
  const toast = useToast();
  const [template, setTemplate] = useState<'dark' | 'redacted' | 'minimal'>('dark');
  const [size, setSize] = useState<'4:5' | '1:1' | '9:16'>('4:5');
  const [showCounts, setShowCounts] = useState(false);
  const [tagSharer, setTagSharer] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  const resolvedTitle = title || (type === 'confession' ? 'Share confession' : 'Share your card');

  const previewUrl =
    type === 'confession'
      ? `/api/confessions/${id}/share.png?template=${template}&size=${size}&counts=${showCounts}&tagSharer=${tagSharer}`
      : `/api/me/stat-card.png?template=${template}&size=${size}`;

  useEffect(() => {
    setImageError(false);
    setImageLoaded(false);
  }, [previewUrl]);

  /**
   * Fetches the authoritative rendered PNG directly from the server.
   */
  const fetchPngBlob = async (): Promise<Blob> => {
    const res = await fetch(previewUrl);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to render share card');
    }
    return await res.blob();
  };

  /**
   * Direct high-resolution file download.
   */
  const handleDownload = async () => {
    try {
      setIsRendering(true);
      const blob = await fetchPngBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = type === 'confession' ? `AtriaFiles-Confession-${id || 'post'}.png` : 'AtriaFiles-Member-Card.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Download Complete', 'Saved high-resolution PNG image.');
    } catch (err: any) {
      toast.danger('Download Failed', err.message || 'Could not download card.');
    } finally {
      setIsRendering(false);
    }
  };

  /**
   * Copy real PNG blob directly to clipboard with HTML5 Canvas fallback.
   */
  const handleCopyImage = async () => {
    try {
      setIsRendering(true);
      const blob = await fetchPngBlob();

      if (navigator.clipboard && 'write' in navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([
          new ClipboardItem({
            'image/png': blob,
          }),
        ]);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 3000);
        toast.success('Copied to Clipboard', 'Ready to paste into Instagram, WhatsApp or Discord.');
      } else {
        // Fallback to download
        await handleDownload();
      }
    } catch (_err) {
      // Fallback
      await handleDownload();
    } finally {
      setIsRendering(false);
    }
  };

  /**
   * Native Mobile Web Share API
   */
  const handleNativeShare = async () => {
    try {
      setIsRendering(true);
      const blob = await fetchPngBlob();
      const file = new File(
        [blob],
        type === 'confession' ? `AtriaFiles-Confession-${id || 'post'}.png` : 'AtriaFiles-Card.png',
        { type: 'image/png' },
      );

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'AtriaFiles Campus Share',
          files: [file],
        });
      } else {
        await handleCopyImage();
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        toast.danger('Share Failed', err.message || 'Could not share image');
      }
    } finally {
      setIsRendering(false);
    }
  };

  return (
    <SheetModal isOpen={isOpen} onClose={onClose} title={resolvedTitle}>
      <div className="p-4 sm:p-6 flex flex-col gap-5 max-w-xl mx-auto font-sans select-none text-left">
        {/* Safety disclaimer note */}
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs font-sans text-[#8E8E9A] leading-relaxed">
          Once you share an image, anyone can see it. Make sure it doesn&apos;t identify anyone.
        </div>

        {/* Authoritative Live PNG Preview Box */}
        <div className="w-full flex flex-col items-center justify-center p-3 rounded-2xl bg-black/60 border border-white/10 overflow-hidden min-h-[300px] relative">
          {!imageLoaded && !imageError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs font-mono text-[#8E8E9A]">
              <span className="w-2 h-2 rounded-full bg-[#E5202F] animate-pulse" />
              <span>Rendering export preview...</span>
            </div>
          )}

          {imageError ? (
            <div className="flex flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[#FF5A66]">
              <span>Preview unavailable</span>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={() => setImageError(false)}
              >
                Retry
              </Button>
            </div>
          ) : (
            <img
              src={previewUrl}
              alt="Card Preview"
              onLoad={() => setImageLoaded(true)}
              onError={() => setImageError(true)}
              className={`max-h-[360px] w-auto rounded-xl object-contain shadow-2xl transition-opacity duration-200 ${
                imageLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          )}
        </div>

        {/* Controls: Template & Aspect Ratio */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label variant="section">CARD TEMPLATE</Label>
            <div className="grid grid-cols-3 gap-1.5 bg-white/[0.03] p-1 rounded-xl border border-white/10">
              {(['dark', 'redacted', 'minimal'] as const).map((t) => (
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

        {/* Optional Toggles for Confessions */}
        {type === 'confession' && (
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs text-[#ECECF1]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showCounts}
                onChange={(e) => setShowCounts(e.target.checked)}
                className="rounded bg-white/10 border-white/20 text-[#E5202F]"
              />
              <span>Show upvotes and comments</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={tagSharer}
                onChange={(e) => setTagSharer(e.target.checked)}
                className="rounded bg-white/10 border-white/20 text-[#E5202F]"
              />
              <span>Tag as shared by you</span>
            </label>
          </div>
        )}

        {/* Action Buttons: Save PNG, Copy Image, Share */}
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-3 border-t border-white/10">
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
