import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  MessageSquare,
  Info,
  ArrowLeft,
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
  Text,
  Label,
  Icon,
} from '../components/ui';
import { useAuth } from '../lib/auth';
import {
  type DmUnlockStatus,
  type DmRequestDto,
  type DmConversationDto,
} from '@atrifiles/shared';
import { ChatView } from '../components/chat/ChatView';

export function DmPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const [activeRoomSlug, setActiveRoomSlug] = useState<string | null>(null);
  const [activeOtherHandle, setActiveOtherHandle] = useState<string>('');

  // 1. DM Unlock Status Query
  const { data: statusData, isLoading: isStatusLoading } = useQuery<{
    ok: boolean;
    status: DmUnlockStatus;
  }>({
    queryKey: ['dm', 'status'],
    queryFn: async () => {
      const res = await fetch('/api/dm/status', { credentials: 'include' });
      return res.json();
    },
    enabled: isAuthenticated,
  });

  // 2. DM Requests Inbox Query
  const { data: requestsData } = useQuery<{
    ok: boolean;
    incoming: DmRequestDto[];
  }>({
    queryKey: ['dm', 'requests'],
    queryFn: async () => {
      const res = await fetch('/api/dm/requests', { credentials: 'include' });
      return res.json();
    },
    enabled: isAuthenticated,
    refetchInterval: 10_000,
  });

  // 3. DM Conversations Query
  const { data: convosData, isLoading: isConvosLoading } = useQuery<{
    ok: boolean;
    conversations: DmConversationDto[];
  }>({
    queryKey: ['dm', 'conversations'],
    queryFn: async () => {
      const res = await fetch('/api/dm/conversations', { credentials: 'include' });
      return res.json();
    },
    enabled: isAuthenticated,
    refetchInterval: 10_000,
  });

  // 4. Accept Request Mutation
  const acceptMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const res = await fetch(`/api/dm/requests/${requestId}/accept`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to accept DM');
      return data;
    },
    onSuccess: (data) => {
      toast.success('Request Accepted', 'Private conversation unlocked.');
      queryClient.invalidateQueries({ queryKey: ['dm'] });
      if (data.roomSlug) {
        setActiveRoomSlug(data.roomSlug);
        setActiveOtherHandle(data.otherUserHandle || 'Student');
      }
    },
    onError: (err: Error) => {
      toast.danger('Action Failed', err.message);
    },
  });

  // 5. Decline Request Mutation
  const declineMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const res = await fetch(`/api/dm/requests/${requestId}/decline`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to decline DM');
      return data;
    },
    onSuccess: () => {
      toast.info('Request Declined', 'DM request was dismissed.');
      queryClient.invalidateQueries({ queryKey: ['dm'] });
    },
    onError: (err: Error) => {
      toast.danger('Action Failed', err.message);
    },
  });

  // 6. Block User Mutation
  const blockMutation = useMutation({
    mutationFn: async (targetHandle: string) => {
      const res = await fetch('/api/dm/block', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetHandle }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to block user');
      return data;
    },
    onSuccess: () => {
      toast.warning('User Blocked', 'They cannot send you DM requests or view your messages.');
      queryClient.invalidateQueries({ queryKey: ['dm'] });
      setActiveRoomSlug(null);
    },
    onError: (err: Error) => {
      toast.danger('Action Failed', err.message);
    },
  });

  const unlockStatus = statusData?.status;
  const isUnlocked = unlockStatus?.unlocked;
  const incomingRequests = requestsData?.incoming || [];
  const conversations = convosData?.conversations || [];

  // Active DM View
  if (activeRoomSlug) {
    return (
      <div className="w-full h-full flex flex-col overflow-hidden text-left">
        <header className="px-4 py-2.5 bg-[#07070A]/90 border-b border-white/10 flex items-center justify-between shrink-0">
          <Cluster gap={8} align="center">
            <button
              type="button"
              aria-label="Back to DM inbox"
              onClick={() => setActiveRoomSlug(null)}
              className="p-1.5 -ml-1 text-[#8E8E9A] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Icon icon={ArrowLeft} size={20} />
            </button>
            <Avatar name={activeOtherHandle} size="sm" />
            <Text variant="title-sm" weight="semibold" className="text-white font-sans">
              @{activeOtherHandle}
            </Text>
          </Cluster>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (activeOtherHandle) blockMutation.mutate(activeOtherHandle);
            }}
            className="text-[#8E8E9A] hover:text-[#FF5A66]"
          >
            Block
          </Button>
        </header>

        <div className="flex-1 min-h-0 overflow-hidden">
          <ChatView roomSlug={activeRoomSlug} />
        </div>
      </div>
    );
  }

  return (
    <PageTransition className="w-full text-left">
      <Page maxWidth="960">
        <Stack gap={24}>
          {/* Header */}
          <Cluster justify="between" align="center">
            <Stack gap={4}>
              <Cluster gap={8} align="center">
                <h1 className="type-h1 text-white">Direct Messages</h1>
                <Badge variant={isUnlocked ? 'success' : 'neutral'} size="sm">
                  {isUnlocked ? 'UNLOCKED' : 'ANTI-SPAM GATE'}
                </Badge>
              </Cluster>
              <Text variant="caption" muted>
                End-to-end pseudonymous 1-on-1 private channels between verified students.
              </Text>
            </Stack>
          </Cluster>

          {/* DM Unlock Progression Card */}
          {isStatusLoading ? (
            <Card>
              <Stack gap={12}>
                <Skeleton className="h-5 w-1/3 rounded" />
                <Skeleton className="h-4 w-full rounded" />
              </Stack>
            </Card>
          ) : (
            !isUnlocked &&
            unlockStatus && (
              <Card className="border-l-2 border-l-[#FFD60A]">
                <Stack gap={12}>
                  <Cluster justify="between" align="center">
                    <Cluster gap={8} align="center">
                      <Icon icon={Info} size={16} className="text-[#FFD60A]" />
                      <Text variant="ui" weight="semibold" className="text-white">
                        DM Privilege Requirements
                      </Text>
                    </Cluster>
                    <Text variant="caption" muted className="font-mono">
                      {unlockStatus.accountAgeDays}/{unlockStatus.requiredAgeDays} Days Active
                    </Text>
                  </Cluster>

                  <Text variant="caption" muted className="leading-relaxed">
                    To prevent spam and harassment, DMs unlock after {unlockStatus.requiredAgeDays} days on campus and {unlockStatus.requiredMessages} public room messages.
                  </Text>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/5">
                    <Cluster justify="between" align="center" className="p-2.5 rounded-lg bg-white/[0.02] border border-white/10">
                      <Text variant="caption">Days On Campus</Text>
                      <Badge variant={unlockStatus.daysRemaining === 0 ? 'success' : 'neutral'} size="sm">
                        {unlockStatus.accountAgeDays}/{unlockStatus.requiredAgeDays}
                      </Badge>
                    </Cluster>

                    <Cluster justify="between" align="center" className="p-2.5 rounded-lg bg-white/[0.02] border border-white/10">
                      <Text variant="caption">Public Messages Sent</Text>
                      <Badge variant={unlockStatus.messagesRemaining === 0 ? 'success' : 'neutral'} size="sm">
                        {unlockStatus.messagesSent}/{unlockStatus.requiredMessages}
                      </Badge>
                    </Cluster>
                  </div>
                </Stack>
              </Card>
            )
          )}

          {/* Incoming Requests Section */}
          {incomingRequests.length > 0 && (
            <Section gap={12}>
              <Label variant="section">INCOMING DM REQUESTS ({incomingRequests.length})</Label>
              <Stack gap={8}>
                {incomingRequests.map((req) => (
                  <Card key={req.id}>
                    <Cluster justify="between" align="center">
                      <Cluster gap={12} align="center">
                        <Avatar name={req.fromUserHandle} size="md" />
                        <div>
                          <Text variant="ui" weight="semibold" className="text-white">
                            @{req.fromUserHandle}
                          </Text>
                          {req.contextSnippet && (
                            <Text variant="caption" muted className="mt-0.5 line-clamp-1">
                              "{req.contextSnippet}"
                            </Text>
                          )}
                        </div>
                      </Cluster>

                      <Cluster gap={8} align="center">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => declineMutation.mutate(req.id)}
                          isLoading={declineMutation.isPending}
                        >
                          Decline
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => acceptMutation.mutate(req.id)}
                          isLoading={acceptMutation.isPending}
                        >
                          Accept
                        </Button>
                      </Cluster>
                    </Cluster>
                  </Card>
                ))}
              </Stack>
            </Section>
          )}

          {/* Active Conversations Section */}
          <Section gap={12}>
            <Label variant="section">CONVERSATIONS</Label>
            {isConvosLoading ? (
              <Stack gap={8}>
                {[1, 2].map((n) => (
                  <Card key={n}>
                    <Cluster gap={12} align="center">
                      <Skeleton className="w-10 h-10 rounded-full" />
                      <Stack gap={8} className="flex-1">
                        <Skeleton className="h-4 w-1/4 rounded" />
                        <Skeleton className="h-3 w-1/2 rounded" />
                      </Stack>
                    </Cluster>
                  </Card>
                ))}
              </Stack>
            ) : conversations.length === 0 ? (
              <Card className="text-center py-12">
                <Stack gap={12} align="center">
                  <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#8E8E9A]">
                    <Icon icon={MessageSquare} size={24} />
                  </div>
                  <Text variant="title-sm" weight="semibold" className="text-white">
                    No active conversations
                  </Text>
                  <Text variant="caption" muted className="max-w-sm">
                    Click any student handle in a public room or collab roster to request a direct private message.
                  </Text>
                </Stack>
              </Card>
            ) : (
              <Stack gap={8}>
                {conversations.map((convo) => (
                  <Card
                    key={convo.roomId}
                    onClick={() => {
                      setActiveRoomSlug(convo.roomSlug);
                      setActiveOtherHandle(convo.otherUserHandle);
                    }}
                    className="cursor-pointer hover:border-white/20 transition-all"
                  >
                    <Cluster justify="between" align="center">
                      <Cluster gap={12} align="center">
                        <Avatar name={convo.otherUserHandle} size="md" />
                        <div>
                          <Text variant="ui" weight="semibold" className="text-white">
                            @{convo.otherUserHandle}
                          </Text>
                          <Text variant="caption" muted className="line-clamp-1 mt-0.5">
                            {convo.lastMessageSnippet || 'Private conversation ready.'}
                          </Text>
                        </div>
                      </Cluster>

                      {convo.lastMessageAt && (
                        <Text variant="caption" muted className="font-mono">
                          {new Date(convo.lastMessageAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </Text>
                      )}
                    </Cluster>
                  </Card>
                ))}
              </Stack>
            )}
          </Section>
        </Stack>
      </Page>
    </PageTransition>
  );
}
