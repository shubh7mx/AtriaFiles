import React, { createContext, useContext, useState } from 'react';
import {
  HeartHandshake,
  Users,
  Sparkles,
  AlertCircle,
  Flag,
  Heart,
} from 'lucide-react';
import {
  SheetModal,
  Button,
  Input,
  Textarea,
  useToast,
} from '../ui';
import { type ReportReason, type SafetyHelplineConfig } from '@atrifiles/shared';

export interface ActionModalContextType {
  openChoiceSheet: () => void;
  openConfess: () => void;
  openCollab: () => void;
  openRequestRoom: () => void;
  openReportSheet: (targetType: 'message' | 'confession' | 'comment' | 'collab_post', targetId: string) => void;
}

const ActionModalContext = createContext<ActionModalContextType | undefined>(undefined);

export function ActionModalProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();

  const [isChoiceOpen, setIsChoiceOpen] = useState(false);
  const [isConfessOpen, setIsConfessOpen] = useState(false);
  const [isCollabOpen, setIsCollabOpen] = useState(false);
  const [isRoomReqOpen, setIsRoomReqOpen] = useState(false);

  // Form states
  const [confessText, setConfessText] = useState('');
  const [collabTitle, setCollabTitle] = useState('');
  const [collabPitch, setCollabPitch] = useState('');
  const [collabTags, setCollabTags] = useState('');
  const [collabSpots, setCollabSpots] = useState(4);
  const [roomName, setRoomName] = useState('');
  const [roomReason, setRoomReason] = useState('');

  // Report Form state
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportTargetType, setReportTargetType] = useState<'message' | 'confession' | 'comment' | 'collab_post'>('message');
  const [reportTargetId, setReportTargetId] = useState('');
  const [reportReason, setReportReason] = useState<ReportReason>('harassment');
  const [reportNote, setReportNote] = useState('');
  const [safetyResources, setSafetyResources] = useState<SafetyHelplineConfig | null>(null);

  const openChoiceSheet = () => setIsChoiceOpen(true);
  const openConfess = () => {
    setIsChoiceOpen(false);
    setIsConfessOpen(true);
  };
  const openCollab = () => {
    setIsChoiceOpen(false);
    setIsCollabOpen(true);
  };
  const openRequestRoom = () => {
    setIsChoiceOpen(false);
    setIsRoomReqOpen(true);
  };

  const openReportSheet = (targetType: 'message' | 'confession' | 'comment' | 'collab_post', targetId: string) => {
    setReportTargetType(targetType);
    setReportTargetId(targetId);
    setReportReason('harassment');
    setReportNote('');
    setSafetyResources(null);
    setIsReportOpen(true);
  };

  const handleConfessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confessText.trim()) return;

    try {
      const res = await fetch('/api/confessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ body: confessText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.danger('Submission Failed', data.error || 'Failed to submit confession.');
        return;
      }

      setConfessText('');
      setIsConfessOpen(false);
      toast.success(
        'Confession Submitted',
        'Your anonymous thought is pending quick moderator review before appearing in feed.',
      );
    } catch {
      toast.danger('Network Error', 'Could not connect to server.');
    }
  };

  const handleCollabSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collabTitle.trim() || !collabPitch.trim()) return;

    const parsedTags = collabTags
      .split(/[\s,]+/)
      .map((t) => t.replace(/^#/, '').trim())
      .filter((t) => t.length > 0)
      .slice(0, 5);

    try {
      const res = await fetch('/api/collab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: collabTitle.trim(),
          description: collabPitch.trim(),
          tags: parsedTags,
          spotsTotal: collabSpots,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.danger('Submission Failed', data.error || 'Failed to create project.');
        return;
      }

      setCollabTitle('');
      setCollabPitch('');
      setCollabTags('');
      setCollabSpots(4);
      setIsCollabOpen(false);
      toast.success('Collab Project Posted', 'Students can now view and join your team workspace.');
    } catch {
      toast.danger('Network Error', 'Could not connect to server.');
    }
  };

  const handleRoomReqSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim() || !roomReason.trim()) return;

    try {
      const res = await fetch('/api/room-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: roomName.trim(),
          purpose: roomReason.trim(),
          whyNeeded: roomReason.trim().length >= 10 ? roomReason.trim() : `${roomReason.trim()} (Community discussion)`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.danger('Submission Failed', data.error || 'Failed to submit room request.');
        return;
      }

      setRoomName('');
      setRoomReason('');
      setIsRoomReqOpen(false);
      toast.success('Room Request Created', 'Your room request has been submitted for review.');
    } catch {
      toast.danger('Network Error', 'Could not connect to server.');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          targetType: reportTargetType,
          targetId: reportTargetId,
          reason: reportReason,
          note: reportNote.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.warning('Report Notice', data.error || 'Failed to submit report.');
        return;
      }

      if (data.isSelfHarm && data.safetyResources) {
        setSafetyResources(data.safetyResources);
        toast.info('Support Resources', 'Confidential helpline contacts displayed below.');
      } else {
        setIsReportOpen(false);
        toast.success('Report Submitted', data.message || 'Report received by moderators.');
      }
    } catch {
      toast.danger('Network Error', 'Could not connect to server.');
    }
  };

  return (
    <ActionModalContext.Provider
      value={{
        openChoiceSheet,
        openConfess,
        openCollab,
        openRequestRoom,
        openReportSheet,
      }}
    >
      {children}

      {/* 1. Choice Sheet */}
      <SheetModal
        isOpen={isChoiceOpen}
        onClose={() => setIsChoiceOpen(false)}
        title="What would you like to share?"
        description="Select an action to contribute anonymously to the Atria campus."
      >
        <div className="grid grid-cols-1 gap-3">
          <button
            type="button"
            onClick={openConfess}
            className="p-4 rounded-2xl glass-elevation-1 border border-white/10 hover:border-[#E5202F]/40 flex items-start gap-4 text-left transition-all group"
          >
            <div className="p-3 rounded-xl bg-[#E5202F]/15 text-[#E5202F] group-hover:scale-105 transition-transform shrink-0">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-white text-sm">Drop a Confession</div>
              <div className="text-xs text-[#8E8E9A] mt-0.5">
                Share anonymous thoughts, relatable stories, or secrets reviewed by moderators.
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={openCollab}
            className="p-4 rounded-2xl glass-elevation-1 border border-white/10 hover:border-[#30D158]/40 flex items-start gap-4 text-left transition-all group"
          >
            <div className="p-3 rounded-xl bg-[#30D158]/15 text-[#30D158] group-hover:scale-105 transition-transform shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-white text-sm">Start a Project Team</div>
              <div className="text-xs text-[#8E8E9A] mt-0.5">
                Post hackathon ideas, smart mobility projects, and recruit student teammates.
              </div>
            </div>
          </button>
        </div>
      </SheetModal>

      {/* 2. Confession Modal */}
      <SheetModal
        isOpen={isConfessOpen}
        onClose={() => setIsConfessOpen(false)}
        title="Post Anonymous Confession"
        description="Strictly anonymous. Never include real names, phone numbers, or social handles."
      >
        <form onSubmit={handleConfessSubmit} className="space-y-4">
          <div className="space-y-1">
            <Textarea
              label="Your Confession"
              rows={4}
              value={confessText}
              onChange={(e) => setConfessText(e.target.value)}
              placeholder="What's happening on campus? Speak freely..."
              maxLength={1500}
              required
            />
            <div className="flex justify-between text-xs text-[#8E8E9A] font-mono px-1">
              <span>Quick review before appearing in feed</span>
              <span>{confessText.length}/1500</span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FFD60A]/10 border border-[#FFD60A]/20 text-xs text-[#FFD60A] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Community Rules: No real names or contact numbers. Confessions are reviewed by mods before appearing in feed.
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setIsConfessOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={!confessText.trim()}
              leftIcon={<Sparkles className="w-4 h-4" />}
            >
              Publish Anonymously
            </Button>
          </div>
        </form>
      </SheetModal>

      {/* 3. Collab Modal */}
      <SheetModal
        isOpen={isCollabOpen}
        onClose={() => setIsCollabOpen(false)}
        title="Start Project Team"
        description="Looking for teammates? Post your card to the Project Collab grid."
      >
        <form onSubmit={handleCollabSubmit} className="space-y-4">
          <Input
            label="Project Title"
            placeholder="e.g. Smart Campus Shuttle Live Tracker"
            value={collabTitle}
            onChange={(e) => setCollabTitle(e.target.value)}
            maxLength={140}
            required
          />

          <Textarea
            label="Pitch & Skill Requirements"
            rows={3}
            placeholder="Describe what you are building and what roles you need filled..."
            value={collabPitch}
            onChange={(e) => setCollabPitch(e.target.value)}
            maxLength={3000}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Tags / Tech Stack"
              placeholder="React, IoT, Python, Design"
              value={collabTags}
              onChange={(e) => setCollabTags(e.target.value)}
            />
            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-xs font-semibold text-[#C4C4D0] uppercase tracking-wider">
                Total Team Spots
              </label>
              <select
                value={collabSpots}
                onChange={(e) => setCollabSpots(Number(e.target.value))}
                className="w-full min-h-11 px-4 py-2.5 rounded-xl bg-white/[0.04] text-[#ECECF1] text-sm border border-white/10 hover:border-white/20 focus:outline-none focus:border-[#E5202F]"
              >
                <option value={2} className="bg-[#14141C]">2 Spots</option>
                <option value={3} className="bg-[#14141C]">3 Spots</option>
                <option value={4} className="bg-[#14141C]">4 Spots</option>
                <option value={5} className="bg-[#14141C]">5 Spots</option>
                <option value={6} className="bg-[#14141C]">6 Spots</option>
                <option value={8} className="bg-[#14141C]">8 Spots</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setIsCollabOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={!collabTitle.trim() || !collabPitch.trim()}
              leftIcon={<Users className="w-4 h-4" />}
            >
              Create Project & Workspace
            </Button>
          </div>
        </form>
      </SheetModal>

      {/* 4. Room Request Modal */}
      <SheetModal
        isOpen={isRoomReqOpen}
        onClose={() => setIsRoomReqOpen(false)}
        title="Request a Campus Room"
        description="Propose a new permanent or temporary chat room for student discussions."
      >
        <form onSubmit={handleRoomReqSubmit} className="space-y-4">
          <Input
            label="Room Name"
            placeholder="e.g. atria-gaming, gate-2026-prep"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            required
          />

          <Textarea
            label="Why does the campus need this room?"
            rows={3}
            placeholder="Explain how this channel helps students..."
            value={roomReason}
            onChange={(e) => setRoomReason(e.target.value)}
            required
          />

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setIsRoomReqOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" disabled={!roomName.trim()}>
              Submit Request
            </Button>
          </div>
        </form>
      </SheetModal>

      {/* 5. Community Report Modal */}
      <SheetModal
        isOpen={isReportOpen}
        onClose={() => {
          setIsReportOpen(false);
          setSafetyResources(null);
        }}
        title="Report Content to Campus Moderators"
        description="Help keep AtriaFiles safe and constructive. Strict reporter anonymity guaranteed."
      >
        {safetyResources ? (
          <div className="space-y-4 text-left">
            <div className="p-5 rounded-2xl bg-[#FFD60A]/10 border border-[#FFD60A]/30 space-y-3">
              <div className="flex items-center gap-2 text-[#FFD60A] font-bold text-sm">
                <Heart className="w-4 h-4 fill-current text-[#FF5A66]" />
                <span>Confidential Support Available 24/7</span>
              </div>
              <p className="text-xs text-[#ECECF1] leading-relaxed">
                {safetyResources.supportMessage}
              </p>

              <div className="space-y-2 pt-2 border-t border-white/10 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#8E8E9A]">National Helpline:</span>
                  <span className="font-bold text-white font-mono">{safetyResources.nationalHelplineNumber}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#8E8E9A]">Campus Counselor:</span>
                  <span className="font-bold text-white font-mono">{safetyResources.campusCounselorContact}</span>
                </div>
              </div>
            </div>

            <Button
              variant="primary"
              size="md"
              className="w-full"
              onClick={() => {
                setIsReportOpen(false);
                setSafetyResources(null);
              }}
            >
              Close Notice
            </Button>
          </div>
        ) : (
          <form onSubmit={handleReportSubmit} className="space-y-4 text-left">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#C4C4D0] uppercase tracking-wider">
                Reason for Report
              </label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as ReportReason)}
                className="w-full min-h-11 px-4 py-2.5 rounded-xl bg-white/[0.04] text-[#ECECF1] text-sm border border-white/10 hover:border-white/20 focus:outline-none focus:border-[#E5202F]"
              >
                <option value="harassment" className="bg-[#14141C]">Harassment or Bullying</option>
                <option value="names/doxxing" className="bg-[#14141C]">Real Names / Doxxing / Contact Details</option>
                <option value="hate" className="bg-[#14141C]">Hate Speech or Abusive Language</option>
                <option value="sexual" className="bg-[#14141C]">Inappropriate / Sexual Content</option>
                <option value="spam" className="bg-[#14141C]">Spam or Unrelated Ads</option>
                <option value="self-harm" className="bg-[#14141C]">Self-Harm or Distress Concerns</option>
                <option value="other" className="bg-[#14141C]">Other Policy Violation</option>
              </select>
            </div>

            <Textarea
              label="Additional Context (Optional)"
              rows={3}
              placeholder="Provide brief context for moderators to review..."
              value={reportNote}
              onChange={(e) => setReportNote(e.target.value)}
              maxLength={500}
            />

            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs text-[#8E8E9A] flex items-center gap-2">
              <Flag className="w-3.5 h-3.5 text-[#E5202F] shrink-0" />
              <span>
                3 distinct reports automatically hide content immediately pending review.
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setIsReportOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="danger"
                size="md"
                leftIcon={<Flag className="w-4 h-4" />}
              >
                Submit Report
              </Button>
            </div>
          </form>
        )}
      </SheetModal>
    </ActionModalContext.Provider>
  );
}

export function useActionModals() {
  const context = useContext(ActionModalContext);
  if (!context) {
    throw new Error('useActionModals must be used within an ActionModalProvider');
  }
  return context;
}
