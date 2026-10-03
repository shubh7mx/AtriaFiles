import { useQuery } from '@tanstack/react-query';
import {
  Plus,
  DoorOpen,
} from 'lucide-react';
import {
  Button,
  Badge,
  PageTransition,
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
import { useActionModals } from '../components/modals/ActionModalProvider';
import { useAuth } from '../lib/auth';
import { type RoomRequestDto } from '@atrifiles/shared';

export function RequestsPage() {
  const { openRequestRoom } = useActionModals();
  const { isAuthenticated } = useAuth();

  // Fetch student's submitted requests
  const { data: reqData, isLoading } = useQuery<{
    ok: boolean;
    requests: RoomRequestDto[];
  }>({
    queryKey: ['room-requests', 'my-requests'],
    queryFn: async () => {
      const res = await fetch('/api/room-requests/my-requests', { credentials: 'include' });
      if (!res.ok) return { ok: true, requests: [] };
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const myRequests = reqData?.requests || [];

  return (
    <PageTransition className="w-full text-left">
      <Page maxWidth="960">
        <Stack gap={24}>
          {/* Header */}
          <Cluster justify="between" align="center">
            <Stack gap={4}>
              <Cluster gap={8} align="center">
                <h1 className="type-h1 text-white">Student Room Requests</h1>
                <Badge variant="accent" size="sm">
                  COMMUNITY
                </Badge>
              </Cluster>
              <Text variant="caption" muted>
                Propose a new permanent or temporary chat channel. Admins review student proposals daily.
              </Text>
            </Stack>

            <Button
              variant="primary"
              size="md"
              onClick={openRequestRoom}
              leftIcon={<Icon icon={Plus} size={16} />}
              className="shadow-[0_0_16px_rgba(229,32,47,0.35)]"
            >
              Propose Room
            </Button>
          </Cluster>

          {/* Requests Stream */}
          {isLoading ? (
            <Stack gap={12}>
              {[1, 2].map((n) => (
                <Card key={n}>
                  <Stack gap={12}>
                    <Skeleton className="h-5 w-1/3 rounded" />
                    <Skeleton className="h-4 w-full rounded" />
                  </Stack>
                </Card>
              ))}
            </Stack>
          ) : myRequests.length === 0 ? (
            <Card className="text-center py-12">
              <Stack gap={12} align="center">
                <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#8E8E9A]">
                  <Icon icon={DoorOpen} size={24} />
                </div>
                <Text variant="title-sm" weight="semibold" className="text-white">
                  No requests submitted
                </Text>
                <Text variant="caption" muted className="max-w-sm">
                  Have an idea for a sports club, coding branch, or campus initiative? Propose a channel today.
                </Text>
                <Button variant="secondary" size="sm" onClick={openRequestRoom}>
                  Submit Channel Proposal
                </Button>
              </Stack>
            </Card>
          ) : (
            <Section gap={12}>
              <Label variant="section">MY SUBMISSIONS ({myRequests.length})</Label>
              <Stack gap={8}>
                {myRequests.map((r) => (
                  <Card key={r.id}>
                    <Stack gap={8}>
                      <Cluster justify="between" align="center">
                        <Cluster gap={8} align="center">
                          <Text variant="title-sm" weight="semibold" className="text-white">
                            #{r.name}
                          </Text>
                          <Badge
                            variant={
                              r.status === 'approved'
                                ? 'success'
                                : r.status === 'rejected'
                                  ? 'danger'
                                  : 'neutral'
                            }
                            size="sm"
                          >
                            {r.status.toUpperCase()}
                          </Badge>
                        </Cluster>

                        <Text variant="caption" muted className="font-mono">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </Text>
                      </Cluster>

                      <Text variant="caption" muted>
                        "{r.purpose}"
                      </Text>

                      {r.decisionNote && (
                        <div className="p-3 rounded-lg bg-white/[0.02] border border-white/10 type-caption text-[#8E8E9A]">
                          <strong className="text-white font-medium">Moderator Note:</strong>{' '}
                          {r.decisionNote}
                        </div>
                      )}
                    </Stack>
                  </Card>
                ))}
              </Stack>
            </Section>
          )}
        </Stack>
      </Page>
    </PageTransition>
  );
}
