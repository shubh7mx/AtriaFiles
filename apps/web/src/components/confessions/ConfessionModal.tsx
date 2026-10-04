import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  SheetModal,
  Button,
  Input,
  Textarea,
  useToast,
} from '../ui';
import { FormField, Notice } from '../ui/FormControls';

export interface ConfessionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const NAMED_CATEGORIES = ['Crush', 'Appreciation', 'Apology'] as const;
const GENERAL_CATEGORIES = ['Funny', 'Vent', 'Wholesome', 'Other'] as const;
const CAMPUS_BRANCHES = ['Computer Science', 'Information Science', 'Electronics & Comm', 'Mechanical', 'Civil', 'AI & ML', 'Not sure'] as const;
const CAMPUS_SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'Not sure'] as const;

export const ConfessionModal: React.FC<ConfessionModalProps> = ({
  isOpen,
  onClose,
}) => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<'named' | 'general'>('general');
  const [firstName, setFirstName] = useState('');
  const [targetBranch, setTargetBranch] = useState<string>('Not sure');
  const [targetSection, setTargetSection] = useState<string>('Not sure');
  const [category, setCategory] = useState<string>('Wholesome');
  const [confessionBody, setConfessionBody] = useState(() => localStorage.getItem('atria_confession_draft') || '');
  const [respectfulCheck, setRespectfulCheck] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  // Autosave draft locally without triggering parent re-renders
  useEffect(() => {
    localStorage.setItem('atria_confession_draft', confessionBody);
  }, [confessionBody]);

  // Set default category on mode change
  useEffect(() => {
    if (mode === 'named') {
      setCategory(NAMED_CATEGORIES[0]);
    } else {
      setCategory(GENERAL_CATEGORIES[0]);
    }
  }, [mode]);

  const validateName = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('First name is required');
      return false;
    }
    if (trimmed.length < 2 || trimmed.length > 30) {
      setNameError('Name must be 2 to 30 characters');
      return false;
    }
    if (!/^[a-zA-Z\s'-]+$/.test(trimmed) || trimmed.split(/\s+/).length > 2) {
      setNameError('Letters and spaces only (max two words). No numbers or special characters');
      return false;
    }
    setNameError(null);
    return true;
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/confessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          body: confessionBody.trim(),
          category,
          targetName: mode === 'named' ? firstName.trim() : undefined,
          targetBranch: mode === 'named' && targetBranch !== 'Not sure' ? targetBranch : undefined,
          targetSection: mode === 'named' && targetSection !== 'Not sure' ? targetSection : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit confession');
      return data;
    },
    onSuccess: () => {
      toast.success(
        'Sent for Review',
        'Your confession will appear after a campus moderator approves it.',
      );
      localStorage.removeItem('atria_confession_draft');
      setConfessionBody('');
      setFirstName('');
      setRespectfulCheck(false);
      onClose();
      queryClient.invalidateQueries({ queryKey: ['confessions'] });
    },
    onError: (err: any) => {
      toast.danger('Submission Failed', err.message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'named' && !validateName(firstName)) return;
    if (confessionBody.length < 20) {
      toast.danger('Too Short', 'Confession must be at least 20 characters.');
      return;
    }
    submitMutation.mutate();
  };

  const isNamed = mode === 'named';
  const isSubmitDisabled =
    confessionBody.length < 20 ||
    confessionBody.length > 1500 ||
    (isNamed && (!firstName || !respectfulCheck || Boolean(nameError))) ||
    submitMutation.isPending;

  return (
    <SheetModal
      isOpen={isOpen}
      onClose={onClose}
      title="Submit Campus Confession"
      description="Anonymous submission. Moderated before publication."
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-left font-sans">
        {/* 1. Mode Segmented Switch: General vs About Someone */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-white/[0.04] border border-white/10">
          <button
            type="button"
            onClick={() => setMode('general')}
            className={`py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
              mode === 'general'
                ? 'bg-white/10 text-white shadow-sm'
                : 'text-[#8E8E9A] hover:text-white'
            }`}
          >
            General Confession
          </button>
          <button
            type="button"
            onClick={() => setMode('named')}
            className={`py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
              mode === 'named'
                ? 'bg-[#E5202F] text-white shadow-[0_0_12px_rgba(229,32,47,0.35)]'
                : 'text-[#8E8E9A] hover:text-white'
            }`}
          >
            About Someone
          </button>
        </div>

        {/* 2. Named Details (Only for About someone) */}
        {isNamed && (
          <div className="space-y-3 p-3.5 rounded-2xl bg-white/[0.02] border border-white/10 animate-in fade-in duration-150">
            <FormField
              label="Their first name"
              required
              helperText="First names only. Never full names, roll numbers, or social handles."
              error={nameError || undefined}
            >
              <Input
                placeholder="e.g. Rahul, Priya, Alex"
                value={firstName}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  setFirstName(e.target.value);
                  if (nameError) validateName(e.target.value);
                }}
                onBlur={() => validateName(firstName)}
                required
                maxLength={30}
              />
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Branch" optional>
                <select
                  value={targetBranch}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setTargetBranch(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans"
                >
                  {CAMPUS_BRANCHES.map((b) => (
                    <option key={b} value={b} className="bg-[#121218]">
                      {b}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Section" optional>
                <select
                  value={targetSection}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setTargetSection(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans"
                >
                  {CAMPUS_SECTIONS.map((s) => (
                    <option key={s} value={s} className="bg-[#121218]">
                      {s}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
          </div>
        )}

        {/* 3. Category Chips */}
        <FormField label="Category" required>
          <div className="flex flex-wrap gap-1.5">
            {(isNamed ? NAMED_CATEGORIES : GENERAL_CATEGORIES).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                  category === cat
                    ? 'bg-[#E5202F]/15 border-[#E5202F]/50 text-white font-semibold'
                    : 'bg-white/5 border-white/10 text-[#8E8E9A] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </FormField>

        {/* 4. Confession Textarea */}
        <FormField
          label="Your confession"
          required
          helperText={`${confessionBody.length}/1500 characters (min 20). Draft saved locally.`}
        >
          <Textarea
            rows={4}
            placeholder={
              isNamed
                ? 'Share your respectful thought, appreciation, or story...'
                : 'Write your anonymous campus confession...'
            }
            value={confessionBody}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setConfessionBody(e.target.value)}
            maxLength={1500}
            required
          />
        </FormField>

        {/* 5. Required Safety Affirmation for Named Confessions */}
        {isNamed && (
          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white/[0.02] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={respectfulCheck}
              onChange={(e) => setRespectfulCheck(e.target.checked)}
              className="mt-0.5"
            />
            <span className="text-xs text-[#ECECF1] leading-relaxed">
              This is respectful and true, and not meant to embarrass, threaten, or pressure anyone.
            </span>
          </label>
        )}

        <Notice variant="neutral" title="Moderator Reviewed">
          A campus moderator reviews every confession before it appears in the public feed.
        </Notice>

        {/* 6. Submit Button */}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={isSubmitDisabled}
          isLoading={submitMutation.isPending}
          className="w-full shadow-[0_0_16px_rgba(229,32,47,0.35)]"
        >
          Submit for Review
        </Button>
      </form>
    </SheetModal>
  );
};
