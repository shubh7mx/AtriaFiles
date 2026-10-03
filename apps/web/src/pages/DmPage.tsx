import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  MessageSquare,
  Info,
  ArrowLeft,
  Users,
  Phone,
  UserX,
} from 'lucide-react';
import {
  Button,
  Badge,
  Avatar,
  PageTransition,
  useToast,
  Skeleton,
  Page,
  Section,
  Stack,
  Cluster,
  Card,
  Tabs,
  GlowCard,
} from '../components/ui';
import { ComingSoon } from '../components/ui/ComingSoon';
import { useAuth } from '../lib/auth';
import {
  type PairRequestDto,
  type PairDto,
} from '@atrifiles/shared';
import { ChatView } from '../components/chat/ChatView';

export function DmPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const [activeTab, setActiveTab] = useState<'chats' | 'requests' | 'pairs'>('chats');
  const [activeRoomSlug, setActiveRoomSlug] = useState<string | null>(null);
  const [activeOtherHandle, setActiveOtherHandle] = useState<string>('');

  // 1. Unlock Status Query
  const { data: statusData, isLoading: isStatusLoading } = useQuery<{
    ok: boolean;
    unlocked: boolean;
    daysRemaining: number;
    messagesRemaining: number;
    accountAgeDays: number;
    messagesSent: number;
  }>({
    queryKey: ['dm', 'unlock-status'],
    queryFn: async () => {
      const res = await fetch('/api/dm/unlock-status', { credentials: 'include' });
      return res.json();
    },
    enabled: isAuthenticated,
  });

  // 2. Incoming Pair Requests Query
  const { data: requestsData } = useQuery<{
    ok: boolean;
    incoming: PairRequestDto[];
  }>({
    queryKey: ['pairs', 'incoming'],
    queryFn: async () => {
      const res = await fetch('/api/pairs/incoming', { credentials: 'include' });
      return res.json();
    },
    enabled: isAuthenticated,
    refetchInterval: 10_000,
  });

  // 3. Active Pairs Query
  const { data: pairsData, isLoading: isPairsLoading } = useQuery<{
    ok: boolean;
    pairs: PairDto[];
  }>({
    queryKey: ['pairs', 'all'],
    queryFn: async () => {
      const res = await fetch('/api/pairs', { credentials: 'include' });
      return res.json();
    },
    enabled: isAuthenticated,
    refetchInterval: 10_000,
  });

  // 4. Accept Pair Mutation
  const acceptMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const res = await fetch(`/api/pairs/${requestId}/accept`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to accept pair request');
      return data;
    },
    onSuccess: (data) => {
      toast.success('Pair Request Accepted', 'Private 1-on-1 thread unlocked.');
      queryClient.invalidateQueries({ queryKey: ['pairs'] });
      if (data.threadId) {
        setActiveRoomSlug(data.threadId);
      }
    },
    onError: (err: Error) => {
      toast.danger('Action Failed', err.message);
    },
  });

  // 5. Silent Decline Pair Mutation
  const declineMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const res = await fetch(`/api/pairs/${requestId}/decline`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to decline');
      return data;
    },
    onSuccess: () => {
      toast.info('Request Dismissed', 'Pair request removed.');
      queryClient.invalidateQueries({ queryKey: ['pairs'] });
    },
    onError: (err: Error) => {
      toast.danger('Action Failed', err.message);
    },
  });

  // 6. Block Mutation
  const blockMutation = useMutation({
    mutationFn: async (targetHandle: string) => {
      const res = await fetch('/api/dm/block', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ targetHandle }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to block');
      return data;
    },
    onSuccess: () => {
      toast.danger('User Blocked', 'User has been blocked and unpaired.');
      queryClient.invalidateQueries({ queryKey: ['pairs'] });
      setActiveRoomSlug(null);
    },
    onError: (err: Error) => {
      toast.danger('Action Failed', err.message);
    },
  });

  const incomingRequests = requestsData?.incoming || [];
  const activePairs = pairsData?.pairs || [];
  const isUnlocked = statusData?.unlocked ?? false;

  // Active Chat Screen
  if (activeRoomSlug) {
    return (
      <div className="w-full h-full flex flex-col bg-[#07070A] overflow-hidden">
        <header className="h-14 border-b border-white/10 px-4 flex items-center justify-between bg-[#121218] shrink-0">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => setActiveRoomSlug(null)}
            >
              Back
            </Button>
            <div className="flex items-center gap-2">
              <Avatar name={activeOtherHandle || 'Student'} size="xs" />
              <span className="text-sm font-bold text-white font-sans">
                @{activeOtherHandle || 'Pair Thread'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ComingSoon featureId="dm_voice_calls">
              <button
                type="button"
                disabled
                className="p-2 rounded-xl border border-white/10 bg-white/[0.02] text-[#8E8E9A] cursor-not-allowed"
              >
                <Phone className="w-4 h-4" />
              </button>
            </ComingSoon>

            <Button
              variant="ghost"
              size="sm"
              leftIcon={<UserX className="w-4 h-4 text-[#FF5A66]" />}
              onClick={() => {
                if (window.confirm(`Block @${activeOtherHandle}? They will not be able to pair or message you.`)) {
                  blockMutation.mutate(activeOtherHandle);
                }
              }}
            >
              Block
            </Button>
          </div>
        </header>

        <div className="flex-1 overflow-hidden">
          <ChatView roomSlug={activeRoomSlug} />
        </div>
      </div>
    );
  }

  return (
    <PageTransition>
      <Page maxWidth="960" className="relative z-10">
        <Stack gap={28}>
          {/* Header */}
          <div className="flex flex-col gap-1 text-left">
            <span className="text-xs font-sans uppercase tracking-[0.06em] text-[#E5202F] font-semibold">
              DIRECT MESSAGING
            </span>
            <h1 className="text-2xl font-bold text-white font-sans">Pair Up &amp; Messages</h1>
            <p className="text-xs text-[#8E8E9A] font-sans">
              Private, mutual 1-on-1 conversations with zero identity leaks.
            </p>
          </div>

          {/* Unlock Eligibility Notice */}
          {!isUnlocked && !isStatusLoading && statusData && (
            <GlowCard intensity="low" className="p-4 text-left border-l-4 border-l-[#FFD60A]">
              <Cluster gap={12} align="start">
                <Info className="w-5 h-5 text-[#FFD60A] shrink-0 mt-0.5" />
                <div className="flex flex-col gap-1 text-xs font-sans">
                  <span className="font-bold text-white">Direct Pairing Locked</span>
                  <span className="text-[#8E8E9A]">
                    To maintain community safety, new accounts unlock pairing after 7 days of membership and 20 campus messages.
                  </span>
                  <span className="text-[#FFD60A] font-medium mt-1">
                    Progress: {statusData.daysRemaining > 0 ? `${statusData.daysRemaining} days remaining` : 'Account age cleared'} &bull;{' '}
                    {statusData.messagesRemaining > 0 ? `${statusData.messagesRemaining} messages remaining` : 'Activity cleared'}
                  </span>
                </div>
              </Cluster>
            </GlowCard>
          )}

          {/* Segmented Tabs: Chats, Requests, Pairs */}
          <Tabs
            items={[
              { id: 'chats', label: 'Chats', badge: activePairs.length > 0 ? activePairs.length : undefined },
              { id: 'requests', label: 'Requests', badge: incomingRequests.length > 0 ? incomingRequests.length : undefined },
              { id: 'pairs', label: 'All Pairs', badge: activePairs.length },
            ]}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as any)}
          />

          {/* TAB 1: Chats */}
          {activeTab === 'chats' && (
            <Section>
              {isPairsLoading ? (
                <Stack gap={12}>
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </Stack>
              ) : activePairs.length === 0 ? (
                <Card className="p-8 text-center bg-[#121218]/50 border-white/5 space-y-2">
                  <MessageSquare className="w-8 h-8 text-[#8E8E9A]/40 mx-auto" />
                  <h3 className="text-sm font-bold text-white font-sans">No active conversations</h3>
                  <p className="text-xs text-[#8E8E9A] max-w-sm mx-auto font-sans">
                    Pair up with classmates from rooms or profiles to begin private 1-on-1 conversations.
                  </p>
                </Card>
              ) : (
                <Stack gap={8}>
                  {activePairs.map((pair) => (
                    <GlowCard
                      key={pair.threadId}
                      intensity="low"
                      interactive
                      onClick={() => {
                        setActiveRoomSlug(pair.threadId);
                        setActiveOtherHandle(pair.pairedUserHandle);
                      }}
                      className="p-4 flex items-center justify-between gap-4 cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={pair.pairedUserHandle} size="sm" />
                        <div className="min-w-0 truncate">
                          <div className="text-xs font-bold text-white font-sans">
                            @{pair.pairedUserHandle}
                          </div>
                          {pair.lastMessageSnippet && (
                            <p className="text-xs text-[#8E8E9A] truncate font-sans mt-0.5">
                              {pair.lastMessageSnippet}
                            </p>
                          )}
                        </div>
                      </div>

                      {pair.lastMessageAt && (
                        <span className="text-[10px] text-[#63636E] shrink-0 font-sans" data-meta="true">
                          {new Date(pair.lastMessageAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </GlowCard>
                  ))}
                </Stack>
              )}
            </Section>
          )}

          {/* TAB 2: Requests */}
          {activeTab === 'requests' && (
            <Section>
              {incomingRequests.length === 0 ? (
                <Card className="p-8 text-center bg-[#121218]/50 border-white/5 space-y-2">
                  <Users className="w-8 h-8 text-[#8E8E9A]/40 mx-auto" />
                  <h3 className="text-sm font-bold text-white font-sans">No pending pair requests</h3>
                  <p className="text-xs text-[#8E8E9A] max-w-sm mx-auto font-sans">
                    When someone requests to pair with you, their invite will appear here with the context snippet.
                  </p>
                </Card>
              ) : (
                <Stack gap={12}>
                  {incomingRequests.map((req) => (
                    <Card key={req.id} className="p-5 bg-[#121218] border-white/10 text-left space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={req.senderHandle} size="sm" />
                          <div>
                            <span className="text-xs font-bold text-white font-sans">
                              @{req.senderHandle}
                            </span>
                            <span className="text-[10px] text-[#8E8E9A] block font-sans" data-meta="true">
                              {new Date(req.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                        <Badge variant="accent" size="sm">
                          Pair Request
                        </Badge>
                      </div>

                      {req.sourceMessageSnippet && (
                        <div className="p-3 rounded-xl bg-white/[0.02] border-l-2 border-l-[#E5202F] text-xs text-[#8E8E9A] italic font-sans">
                          &ldquo;{req.sourceMessageSnippet}&rdquo;
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => declineMutation.mutate(req.id)}
                          disabled={declineMutation.isPending}
                        >
                          Decline
                        </Button>

                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => acceptMutation.mutate(req.id)}
                          disabled={acceptMutation.isPending}
                        >
                          Accept
                        </Button>
                      </div>
                    </Card>
                  ))}
                </Stack>
              )}
            </Section>
          )}

          {/* TAB 3: All Pairs */}
          {activeTab === 'pairs' && (
            <Section>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {activePairs.map((pair) => (
                  <Card key={pair.threadId} className="p-4 bg-[#121218] border-white/10 text-left flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={pair.pairedUserHandle} size="sm" />
                      <div className="truncate">
                        <div className="text-xs font-bold text-white font-sans truncate">
                          @{pair.pairedUserHandle}
                        </div>
                        <span className="text-[10px] text-[#30D158] font-sans block">Paired</span>
                      </div>
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setActiveRoomSlug(pair.threadId);
                        setActiveOtherHandle(pair.pairedUserHandle);
                      }}
                      className="text-xs"
                    >
                      Message
                    </Button>
                  </Card>
                ))}
              </div>
            </Section>
          )}
        </Stack>
      </Page>
    </PageTransition>
  );
}
