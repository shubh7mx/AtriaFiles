import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { type PublicProfileDTO, APP_ROUTES } from '@atrifiles/shared';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../layout/primitives/Card';
import { Textarea } from '../ui/Textarea';
import { useToast } from '../ui/Toast';
import {
  Shield,
  ShieldCheck,
  UserX,
  Calendar,
  Flame,
  Users,
  Sparkles,
  MessageSquare,
  Send,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export interface ProfileCardProps {
  handle: string;
  onClose?: () => void;
  isSheet?: boolean;
}

export const ProfileCard: React.FC<ProfileCardProps> = ({
  handle,
  onClose,
  isSheet = false,
}) => {
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [isComposingDm, setIsComposingDm] = useState(false);
  const [dmText, setDmText] = useState('');
  const [pairSent, setPairSent] = useState(false);

  const cleanHandle = handle.replace(/^@/, '');

  const { data, isLoading, error } = useQuery<{ ok: boolean; profile?: PublicProfileDTO; error?: string }>({
    queryKey: ['user-profile', cleanHandle],
    queryFn: async () => {
      const res = await fetch(`/api/users/${encodeURIComponent(cleanHandle)}`, { credentials: 'include' });
      return res.json();
    },
    staleTime: 60_000,
  });

  const pairMutation = useMutation({
    mutationFn: async (initialMessage?: string) => {
      const res = await fetch('/api/pairs/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          targetHandle: cleanHandle,
          initialMessage: initialMessage?.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to send pair request');
      return json;
    },
    onSuccess: (data) => {
      if (data.autoMatched || data.threadId) {
        toast.success('Paired!', `You are now paired with @${cleanHandle}`);
        if (onClose) onClose();
        navigate(APP_ROUTES.messages);
      } else {
        toast.success(
          isComposingDm ? 'DM Request Sent' : 'Pair Request Sent',
          `Your message invite was sent to @${cleanHandle}`,
        );
        setPairSent(true);
        setIsComposingDm(false);
        setDmText('');
      }
      queryClient.invalidateQueries({ queryKey: ['pairs'] });
    },
    onError: (err: any) => {
      toast.danger('Action Failed', err.message);
    },
  });

  if (isLoading) {
    return (
      <div className="p-5 flex flex-col items-center gap-3 animate-pulse">
        <div className="w-16 h-16 rounded-full bg-white/10" />
        <div className="h-4 w-28 bg-white/10 rounded" />
        <div className="h-3 w-40 bg-white/10 rounded" />
      </div>
    );
  }

  if (error || !data?.ok || !data.profile) {
    return (
      <Card elevation={2} className="p-5 text-center bg-[#121218] border-white/10">
        <UserX className="w-8 h-8 text-[#8E8E9A] mx-auto mb-2" />
        <h4 className="text-sm font-bold text-white font-sans mb-1">Profile Unavailable</h4>
        <p className="text-xs text-[#8E8E9A] font-sans">
          {data?.error || "This profile isn't available."}
        </p>
      </Card>
    );
  }

  const { profile } = data;

  const handleFullProfile = () => {
    if (onClose) onClose();
    navigate(APP_ROUTES.profile(profile.handle));
  };

  const handleSendDmRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dmText.trim()) return;
    pairMutation.mutate(dmText.trim());
  };

  return (
    <div className="flex flex-col gap-4 w-full text-left font-sans select-none">
      {/* 1. Header: Avatar & Identity Details */}
      <div className="flex items-start gap-3.5">
        <Avatar
          name={profile.handle}
          config={profile.avatarConfig}
          size={56}
          className="ring-2 ring-white/15 shadow-[0_0_16px_rgba(0,0,0,0.5)] shrink-0"
        />

        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-white font-sans truncate">
              @{profile.handle}
            </h3>
            {profile.role === 'admin' && (
              <Badge variant="accent" size="sm">
                <ShieldCheck className="w-3 h-3 mr-1" />
                ADMIN
              </Badge>
            )}
            {profile.role === 'mod' && (
              <Badge variant="warning" size="sm">
                <Shield className="w-3 h-3 mr-1" />
                MOD
              </Badge>
            )}
          </div>

          <span className="text-[#E5202F] font-semibold text-[11px] uppercase tracking-wider">
            {profile.tierTitle || 'Campus Member'}
          </span>

          <div className="flex items-center gap-3 text-[11px] text-[#8E8E9A] font-sans mt-0.5" data-meta="true">
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[#8E8E9A]" />
              Joined {profile.joinedMonthYear}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Stats Grid: Karma & Status */}
      <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#E5202F]/10 text-[#FF5A66]">
            <Flame className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] text-[#8E8E9A] block uppercase tracking-wider">Karma</span>
            <span className="text-xs font-bold text-white font-mono">
              {profile.karma !== null && profile.karma !== undefined ? profile.karma : (profile.stats?.messagesSent || 0) * 2}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#5E9EFF]/10 text-[#5E9EFF]">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] text-[#8E8E9A] block uppercase tracking-wider">Status</span>
            <span className="text-xs font-bold text-[#30D158] truncate block">Active</span>
          </div>
        </div>
      </div>

      {/* 3. Inline DM Composer (If user clicked "Send DM") */}
      {isComposingDm ? (
        <form onSubmit={handleSendDmRequest} className="flex flex-col gap-2 p-3 rounded-xl bg-black/40 border border-[#E5202F]/30 animate-in fade-in duration-150">
          <div className="flex items-center justify-between pb-1 border-b border-white/10">
            <span className="text-[11px] font-bold text-white font-sans flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#E5202F]" />
              Send DM Request to @{cleanHandle}
            </span>
            <button
              type="button"
              onClick={() => setIsComposingDm(false)}
              className="text-[#8E8E9A] hover:text-white p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <Textarea
            rows={2}
            maxLength={300}
            placeholder={`Say hello or introduce yourself to @${cleanHandle}...`}
            value={dmText}
            onChange={(e) => setDmText(e.target.value)}
            autoFocus
            className="text-xs bg-white/[0.03] border-white/10 focus:border-[#E5202F]"
          />

          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-[#63636E] font-mono" data-meta="true">
              {dmText.length}/300
            </span>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsComposingDm(false)}
                className="text-xs h-7 px-2"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                leftIcon={<Send className="w-3 h-3" />}
                disabled={!dmText.trim() || pairMutation.isPending}
                isLoading={pairMutation.isPending}
                className="text-xs h-7 px-3 shadow-[0_0_12px_rgba(229,32,47,0.35)]"
              >
                Send Request
              </Button>
            </div>
          </div>
        </form>
      ) : (
        /* 4. Action Buttons: Pair Up, DM / Message, Profile */
        <div className="flex items-center gap-2 pt-2 border-t border-white/10 flex-wrap">
          {profile.messageStatus !== 'self' && (
            <>
              {/* Pair Up Button */}
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Users className="w-3.5 h-3.5" />}
                onClick={() => pairMutation.mutate()}
                disabled={pairSent || pairMutation.isPending || profile.messageStatus === 'blocked'}
                className="flex-1 text-xs"
              >
                {pairSent ? 'Request Sent' : 'Pair Up'}
              </Button>

              {/* Direct Message (DM) Button */}
              <Button
                variant="primary"
                size="sm"
                leftIcon={<MessageSquare className="w-3.5 h-3.5" />}
                onClick={() => setIsComposingDm(true)}
                disabled={pairSent || profile.messageStatus === 'blocked'}
                className="flex-1 text-xs shadow-[0_0_16px_rgba(229,32,47,0.3)]"
              >
                DM
              </Button>
            </>
          )}

          {/* Full Profile View */}
          <Button
            variant={profile.messageStatus === 'self' ? 'primary' : 'outline'}
            size="sm"
            onClick={handleFullProfile}
            className="flex-1 text-xs"
          >
            {isSheet ? 'View Profile' : 'Profile'}
          </Button>
        </div>
      )}
    </div>
  );
};
