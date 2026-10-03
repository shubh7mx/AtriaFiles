import { useState } from 'react';
import { Flag, Undo2 } from 'lucide-react';
import {
  SheetModal,
  Button,
  Cluster,
  Text,
  Label,
  Switch,
  useToast,
} from './';

export interface ReportSheetProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: 'message' | 'confession' | 'comment' | 'collab' | 'dm_message' | 'profile' | 'room' | 'avatar';
  targetId: string;
  targetLabel?: string;
}

const REPORT_REASONS = [
  { id: 'harassment', label: 'Harassment or bullying', desc: 'Targeted attacks or intimidation.' },
  { id: 'doxxing', label: 'Names or personal info', desc: 'Real identity, numbers, or private details.' },
  { id: 'sexual', label: 'Sexual content', desc: 'Explicit or non-consensual content.' },
  { id: 'hate', label: 'Hate speech', desc: 'Attacks on identity, religion, or background.' },
  { id: 'violence', label: 'Threats or violence', desc: 'Direct physical threats or incitement.' },
  { id: 'self_harm', label: 'Self-harm concern', desc: 'Expressions of self-injury or suicide.' },
  { id: 'spam', label: 'Spam or scam', desc: 'Phishing links or repeated unwanted promotions.' },
  { id: 'impersonation', label: 'Impersonation', desc: 'Pretending to be another operative or staff.' },
  { id: 'offensive_name_or_avatar', label: 'Offensive name or avatar', desc: 'Violates naming guidelines.' },
  { id: 'other', label: 'Other', desc: 'Other community rule violations.' },
] as const;

export function ReportSheet({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetLabel = 'Content',
}: ReportSheetProps) {
  const toast = useToast();
  const [selectedReason, setSelectedReason] = useState<string>('harassment');
  const [note, setNote] = useState('');
  const [blockUser, setBlockUser] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedReportId, setSubmittedReportId] = useState<string | null>(null);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/reports/unified', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType,
          targetId,
          reason: selectedReason,
          details: note.trim() || undefined,
          blockUser,
        }),
      });

      const data = await res.json();
      if (data.ok) {
        setSubmittedReportId(data.reportId);
        toast.info('Report Dispatched', 'A campus moderator will review this file. You will not be identified.');

        if (data.helplineInfo) {
          toast.warning('Support Available', data.helplineInfo.text);
        }

        setTimeout(() => {
          onClose();
          setSubmittedReportId(null);
        }, 1200);
      } else {
        toast.error('Submission Failed', data.error || 'Could not submit report.');
      }
    } catch {
      toast.error('Network Error', 'Check your terminal connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUndo = async () => {
    if (!submittedReportId) return;
    try {
      await fetch(`/api/reports/undo/${submittedReportId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      toast.success('Report Undone', 'Accidental report cancelled.');
      onClose();
    } catch {
      toast.error('Undo Failed', 'Could not undo report.');
    }
  };

  return (
    <SheetModal isOpen={isOpen} onClose={onClose} title={`Report ${targetLabel}`}>
      <div className="p-4 sm:p-6 flex flex-col gap-6 max-w-lg mx-auto">
        {/* Step 1: Reason Selector */}
        <div className="flex flex-col gap-2">
          <Label variant="section">SELECT VIOLATION TYPE</Label>
          <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto custom-thin-scrollbar pr-1">
            {REPORT_REASONS.map((r) => {
              const isSelected = selectedReason === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedReason(r.id)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                    isSelected
                      ? 'bg-[#E5202F]/15 border-[#E5202F] text-white'
                      : 'bg-white/[0.02] border-white/10 text-[#8E8E9A] hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="type-ui font-mono font-bold text-white text-xs">{r.label}</span>
                  <span className="text-[11px] text-[#8E8E9A]">{r.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Optional Note */}
        <div className="flex flex-col gap-2">
          <Label variant="section">OPTIONAL CONTEXT (MAX 300 CHARS)</Label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 300))}
            placeholder="Brief explanation for the mod team..."
            rows={2}
            className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs font-mono text-white placeholder:text-[#8E8E9A]/50 focus:outline-none focus:border-[#E5202F]"
          />
        </div>

        {/* Block User Checkbox (For non-confessions) */}
        {targetType !== 'confession' && (
          <Cluster justify="between" align="center" className="p-3 rounded-xl bg-white/[0.02] border border-white/10">
            <div>
              <Text variant="ui" weight="semibold" className="text-white">
                Also Block This Operative
              </Text>
              <Text variant="caption" muted>
                Collapses their messages and restricts DM requests.
              </Text>
            </div>
            <Switch checked={blockUser} onChange={setBlockUser} />
          </Cluster>
        )}

        {/* Action Controls */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>

          {submittedReportId ? (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Undo2 className="w-4 h-4" />}
              onClick={handleUndo}
            >
              Undo Report (10s)
            </Button>
          ) : (
            <Button
              variant="danger"
              size="sm"
              leftIcon={<Flag className="w-4 h-4" />}
              onClick={handleSubmit}
              isLoading={isSubmitting}
            >
              Submit Report
            </Button>
          )}
        </div>
      </div>
    </SheetModal>
  );
}
