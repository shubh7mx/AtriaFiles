import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Shield,
  Trash2,
  Search,
  Plus,
  BarChart3,
  FileText,
  AlertTriangle,
  Users,
  MessageSquare,
  DoorOpen,
} from 'lucide-react';
import {
  Button,
  Badge,
  Tabs,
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
  type ReportDto,
  type ModActionAuditDto,
  type ProtectedTermDto,
  type ModUserDto,
  type RoomRequestDto,
  type GroupedRoomsResponse,
} from '@atrifiles/shared';

export function AdminPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<
    'review' | 'first_year' | 'requests' | 'users' | 'rooms' | 'terms' | 'audit' | 'stats'
  >('review');

  const [userSearch, setUserSearch] = useState('');
  const [newTerm, setNewTerm] = useState('');
  const [newTermKind, setNewTermKind] = useState<'name' | 'banned_word'>('name');

  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomSlug, setNewRoomSlug] = useState('');
  const [newRoomDesc, setNewRoomDesc] = useState('');
  const [newRoomCategory, setNewRoomCategory] = useState<'social' | 'campus' | 'requested'>('campus');
  const [newRoomRules, setNewRoomRules] = useState('');

  // 1. Review Queue Query
  const { data: queueData, isLoading: isQueueLoading } = useQuery<{
    ok: boolean;
    pendingConfessions: Array<{ id: string; body: string; createdAt: string }>;
    reportedItems: ReportDto[];
  }>({
    queryKey: ['mod', 'review-queue'],
    queryFn: async () => {
      const res = await fetch('/api/mod/review-queue', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 10_000,
  });

  // 1b. First-Year Verification Requests Query
  const { data: firstYearData, isLoading: isFirstYearLoading } = useQuery<{
    ok: boolean;
    requests: Array<{
      id: string;
      admissionNumber: string;
      email: string;
      branch: string;
      status: string;
      createdAt: string;
    }>;
  }>({
    queryKey: ['admin', 'first-year-requests'],
    queryFn: async () => {
      const res = await fetch('/api/admin/first-year-requests', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 10_000,
  });

  // 2. Room Requests Query
  const { data: roomReqData, isLoading: isRoomReqLoading } = useQuery<{
    ok: boolean;
    requests: RoomRequestDto[];
  }>({
    queryKey: ['admin', 'rooms', 'requests'],
    queryFn: async () => {
      const res = await fetch('/api/admin/rooms/requests', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 10_000,
  });

  // 3. User Directory Query
  const { data: usersData, isLoading: isUsersLoading } = useQuery<{
    ok: boolean;
    users: ModUserDto[];
  }>({
    queryKey: ['mod', 'users', userSearch],
    queryFn: async () => {
      const url = userSearch
        ? `/api/mod/users?search=${encodeURIComponent(userSearch)}`
        : '/api/mod/users';
      const res = await fetch(url, { credentials: 'include' });
      return res.json();
    },
  });

  // 4. Protected Terms Query
  const { data: termsData } = useQuery<{
    ok: boolean;
    terms: ProtectedTermDto[];
  }>({
    queryKey: ['mod', 'protected-terms'],
    queryFn: async () => {
      const res = await fetch('/api/mod/protected-terms', { credentials: 'include' });
      return res.json();
    },
  });

  // 5. Audit Log Query
  const { data: auditData } = useQuery<{
    ok: boolean;
    actions: ModActionAuditDto[];
  }>({
    queryKey: ['mod', 'audit-log'],
    queryFn: async () => {
      const res = await fetch('/api/mod/audit-log', { credentials: 'include' });
      return res.json();
    },
  });

  // 6. Analytics Stats Query
  const { data: statsData } = useQuery<{
    ok: boolean;
    stats: {
      usersCount: number;
      messagesCount: number;
      confessionsCount: number;
      collabCount: number;
      roomsCount: number;
    };
  }>({
    queryKey: ['mod', 'stats'],
    queryFn: async () => {
      const res = await fetch('/api/mod/stats', { credentials: 'include' });
      const data = await res.json();
      if (!data.ok || !data.stats) {
        return {
          ok: true,
          stats: {
            usersCount: 0,
            messagesCount: 0,
            confessionsCount: 0,
            collabCount: 0,
            roomsCount: 0,
          },
        };
      }
      return {
        ok: true,
        stats: {
          usersCount: data.stats.totalUsers || 0,
          messagesCount: data.stats.totalMessages || 0,
          confessionsCount: data.stats.totalConfessions || 0,
          collabCount: data.stats.totalCollabs || 0,
          roomsCount: data.stats.openReports || 0,
        },
      };
    },
  });

  // 7. Rooms List Query
  const { data: roomsData } = useQuery<GroupedRoomsResponse>({
    queryKey: ['rooms', 'grouped'],
    queryFn: async () => {
      const res = await fetch('/api/rooms', { credentials: 'include' });
      return res.json();
    },
  });

  // Moderation Mutations
  const resolveReportMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: string }) => {
      const res = await fetch(`/api/mod/reports/${id}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action }),
      });
      return res.json();
    },
    onSuccess: () => {
      toast.success('Report Settled', 'Action recorded in audit log.');
      queryClient.invalidateQueries({ queryKey: ['mod', 'review-queue'] });
      queryClient.invalidateQueries({ queryKey: ['mod', 'audit-log'] });
    },
  });

  const approveConfessionMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/mod/confessions/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({}),
      });
      return res.json();
    },
    onSuccess: () => {
      toast.success('Approved', 'Confession is now live.');
      queryClient.invalidateQueries({ queryKey: ['mod', 'review-queue'] });
    },
  });

  const rejectConfessionMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/mod/confessions/${id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ reason: 'Declined by moderator' }),
      });
      return res.json();
    },
    onSuccess: () => {
      toast.info('Rejected', 'Confession declined.');
      queryClient.invalidateQueries({ queryKey: ['mod', 'review-queue'] });
    },
  });

  const approveFirstYearMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/first-year-requests/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to approve');
      return data;
    },
    onSuccess: () => {
      toast.success('Approved', 'First-year student verified and welcome email dispatched.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'first-year-requests'] });
      queryClient.invalidateQueries({ queryKey: ['mod', 'audit-log'] });
    },
    onError: (err: Error) => toast.danger('Approval Failed', err.message),
  });

  const rejectFirstYearMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/first-year-requests/${id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ reason: 'Admission details unverified' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reject');
      return data;
    },
    onSuccess: () => {
      toast.info('Rejected', 'Verification request declined.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'first-year-requests'] });
      queryClient.invalidateQueries({ queryKey: ['mod', 'audit-log'] });
    },
    onError: (err: Error) => toast.danger('Rejection Failed', err.message),
  });

  // Room Request Approve / Reject
  const approveRoomRequestMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/rooms/requests/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to approve room request');
      return data;
    },
    onSuccess: (data) => {
      toast.success('Room Approved', data.message || 'Room created.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'rooms', 'requests'] });
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      queryClient.invalidateQueries({ queryKey: ['mod', 'audit-log'] });
    },
    onError: (err: Error) => toast.danger('Approval Failed', err.message),
  });

  const rejectRoomRequestMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/rooms/requests/${id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ reason: 'Proposal declined by administrators' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reject room request');
      return data;
    },
    onSuccess: () => {
      toast.info('Proposal Rejected', 'Request marked as declined.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'rooms', 'requests'] });
      queryClient.invalidateQueries({ queryKey: ['mod', 'audit-log'] });
    },
    onError: (err: Error) => toast.danger('Rejection Failed', err.message),
  });

  // User Actions
  const muteUserMutation = useMutation({
    mutationFn: async ({ userId, hours }: { userId: string; hours: number }) => {
      const res = await fetch(`/api/mod/users/${userId}/mute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ durationHours: hours }),
      });
      return res.json();
    },
    onSuccess: () => {
      toast.warning('User Muted', 'Temporary restriction applied.');
      queryClient.invalidateQueries({ queryKey: ['mod', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['mod', 'audit-log'] });
    },
  });

  const banUserMutation = useMutation({
    mutationFn: async ({ userId, reason }: { userId: string; reason: string }) => {
      const res = await fetch(`/api/mod/users/${userId}/ban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ reason }),
      });
      return res.json();
    },
    onSuccess: () => {
      toast.danger('User Banned', 'Account permanently suspended.');
      queryClient.invalidateQueries({ queryKey: ['mod', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['mod', 'audit-log'] });
    },
  });

  // Direct Room Creation
  const createRoomMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: newRoomName.trim(),
          slug: newRoomSlug.trim().toLowerCase().replace(/\s+/g, '-'),
          description: newRoomDesc.trim(),
          category: newRoomCategory,
          rules: newRoomRules.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create room');
      return data;
    },
    onSuccess: (data) => {
      toast.success('Channel Created', `#${data.room?.slug || 'room'} is now active.`);
      setNewRoomName('');
      setNewRoomSlug('');
      setNewRoomDesc('');
      setNewRoomRules('');
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      queryClient.invalidateQueries({ queryKey: ['mod', 'audit-log'] });
    },
    onError: (err: Error) => toast.danger('Failed', err.message),
  });

  // Protected Terms Add/Remove
  const addTermMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/mod/protected-terms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ term: newTerm.trim(), kind: newTermKind }),
      });
      return res.json();
    },
    onSuccess: () => {
      setNewTerm('');
      toast.success('Term Added', 'Guardrail dictionary updated.');
      queryClient.invalidateQueries({ queryKey: ['mod', 'protected-terms'] });
    },
  });

  const deleteTermMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/mod/protected-terms/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      return res.json();
    },
    onSuccess: () => {
      toast.info('Term Removed', 'Guardrail deleted.');
      queryClient.invalidateQueries({ queryKey: ['mod', 'protected-terms'] });
    },
  });

  const reportedItems = queueData?.reportedItems || [];
  const pendingConfessions = queueData?.pendingConfessions || [];
  const firstYearRequests = firstYearData?.requests || [];
  const roomRequests = roomReqData?.requests || [];
  const usersList = usersData?.users || [];
  const terms = termsData?.terms || [];
  const auditLogs = auditData?.actions || [];
  const stats = statsData?.stats;

  const allRooms = [
    ...(roomsData?.social || []),
    ...(roomsData?.campus || []),
    ...(roomsData?.requested || []),
  ];

  return (
    <PageTransition className="w-full text-left">
      <Page maxWidth="960">
        <Stack gap={24}>
          {/* Header */}
          <Cluster justify="between" align="center">
            <Stack gap={4}>
              <Cluster gap={8} align="center">
                <h1 className="type-h1 text-white">Campus Console</h1>
                <Badge variant="danger" size="sm">
                  RESTRICTED
                </Badge>
              </Cluster>
              <Text variant="caption" muted>
                Moderation queue, community safety rules, and platform management.
              </Text>
            </Stack>

            <Cluster gap={8} align="center">
              <Avatar name={user?.handle || 'Admin'} size="sm" />
              <Text variant="caption" muted className="font-mono">
                @{user?.handle}
              </Text>
            </Cluster>
          </Cluster>

          {/* Nav Tabs */}
          <div className="w-full overflow-x-auto custom-thin-scrollbar">
            <Tabs
              items={[
                {
                  id: 'review',
                  label: `Review Queue (${reportedItems.length + pendingConfessions.length})`,
                  icon: <Icon icon={AlertTriangle} size={16} />,
                },
                {
                  id: 'first_year',
                  label: `First-Year Approvals (${firstYearRequests.length})`,
                  icon: <Icon icon={Users} size={16} />,
                },
                {
                  id: 'requests',
                  label: `Room Requests (${roomRequests.filter((r) => r.status === 'pending').length})`,
                  icon: <Icon icon={DoorOpen} size={16} />,
                },
                { id: 'rooms', label: 'Manage Rooms', icon: <Icon icon={MessageSquare} size={16} /> },
                { id: 'users', label: 'User Directory', icon: <Icon icon={Users} size={16} /> },
                { id: 'terms', label: 'Guardrails', icon: <Icon icon={Shield} size={16} /> },
                { id: 'audit', label: 'Audit Log', icon: <Icon icon={FileText} size={16} /> },
                { id: 'stats', label: 'Overview', icon: <Icon icon={BarChart3} size={16} /> },
              ]}
              activeId={activeTab}
              onChange={(id) => setActiveTab(id as typeof activeTab)}
              layoutId="admin-console-tabs"
            />
          </div>

          {/* TAB 1: Review Queue */}
          {activeTab === 'review' && (
            <Stack gap={24}>
              {/* Reported Content */}
              <Section gap={12}>
                <Label variant="section">FLAGGED BY STUDENTS ({reportedItems.length})</Label>
                {isQueueLoading ? (
                  <Card>
                    <Skeleton className="h-16 w-full rounded" />
                  </Card>
                ) : reportedItems.length === 0 ? (
                  <Card className="text-center py-8">
                    <Text variant="caption" muted>
                      Zero flagged items in the queue.
                    </Text>
                  </Card>
                ) : (
                  <Stack gap={8}>
                    {reportedItems.map((rep) => (
                      <Card key={rep.id} className="border-l-2 border-l-[#FF5A66]">
                        <Stack gap={8}>
                          <Cluster justify="between" align="center">
                            <Badge variant="danger" size="sm">
                              {rep.reason.toUpperCase()}
                            </Badge>
                            <Text variant="caption" muted className="font-mono">
                              Target: {rep.targetType} #{rep.targetId.slice(0, 8)}
                            </Text>
                          </Cluster>

                          {rep.note && (
                            <Text variant="caption" muted>
                              Note: "{rep.note}"
                            </Text>
                          )}

                          <Cluster justify="end" gap={8} className="pt-2 border-t border-white/5">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => resolveReportMutation.mutate({ id: rep.id, action: 'dismissed' })}
                            >
                              Dismiss
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => resolveReportMutation.mutate({ id: rep.id, action: 'content_deleted' })}
                            >
                              Delete & Warn
                            </Button>
                          </Cluster>
                        </Stack>
                      </Card>
                    ))}
                  </Stack>
                )}
              </Section>

              {/* Pending Confessions */}
              <Section gap={12}>
                <Label variant="section">PENDING CONFESSIONS ({pendingConfessions.length})</Label>
                {pendingConfessions.length === 0 ? (
                  <Card className="text-center py-8">
                    <Text variant="caption" muted>
                      Zero confessions waiting for approval.
                    </Text>
                  </Card>
                ) : (
                  <Stack gap={8}>
                    {pendingConfessions.map((c) => (
                      <Card key={c.id}>
                        <Stack gap={8}>
                          <Text variant="body" className="text-white">
                            "{c.body}"
                          </Text>
                          <Cluster justify="end" gap={8} className="pt-2 border-t border-white/5">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => rejectConfessionMutation.mutate(c.id)}
                            >
                              Decline
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => approveConfessionMutation.mutate(c.id)}
                            >
                              Approve
                            </Button>
                          </Cluster>
                        </Stack>
                      </Card>
                    ))}
                  </Stack>
                )}
              </Section>
            </Stack>
          )}

          {/* TAB 1B: First-Year Approvals */}
          {activeTab === 'first_year' && (
            <Section gap={12}>
              <Label variant="section">FIRST-YEAR ADMISSION VERIFICATIONS ({firstYearRequests.length})</Label>
              {isFirstYearLoading ? (
                <Card>
                  <Skeleton className="h-16 w-full rounded" />
                </Card>
              ) : firstYearRequests.length === 0 ? (
                <Card className="text-center py-8">
                  <Text variant="caption" muted>
                    Zero first-year verification applications pending review.
                  </Text>
                </Card>
              ) : (
                <Stack gap={8}>
                  {firstYearRequests.map((req) => (
                    <Card key={req.id}>
                      <Stack gap={8}>
                        <Cluster justify="between" align="center">
                          <div>
                            <span className="text-sm font-bold text-white font-sans">
                              {req.email}
                            </span>
                            <span className="text-xs text-[#8E8E9A] block mt-0.5">
                              Branch: <strong className="text-[#ECECF1]">{req.branch}</strong> · Adm No: <strong className="font-mono text-[#ECECF1]">{req.admissionNumber}</strong>
                            </span>
                          </div>
                          <Badge variant="neutral" size="sm">
                            {req.status.toUpperCase()}
                          </Badge>
                        </Cluster>

                        <Cluster justify="end" gap={8} className="pt-2 border-t border-white/5">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => rejectFirstYearMutation.mutate(req.id)}
                            disabled={rejectFirstYearMutation.isPending}
                          >
                            Decline
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => approveFirstYearMutation.mutate(req.id)}
                            disabled={approveFirstYearMutation.isPending}
                            className="shadow-[0_0_12px_rgba(255,59,71,0.35)]"
                          >
                            Approve &amp; Send Welcome Email
                          </Button>
                        </Cluster>
                      </Stack>
                    </Card>
                  ))}
                </Stack>
              )}
            </Section>
          )}

          {/* TAB 2: Room Requests */}
          {activeTab === 'requests' && (
            <Section gap={12}>
              <Label variant="section">STUDENT ROOM PROPOSALS ({roomRequests.length})</Label>
              {isRoomReqLoading ? (
                <Card>
                  <Skeleton className="h-16 w-full rounded" />
                </Card>
              ) : roomRequests.length === 0 ? (
                <Card className="text-center py-8">
                  <Text variant="caption" muted>
                    Zero student room proposals pending review.
                  </Text>
                </Card>
              ) : (
                <Stack gap={8}>
                  {roomRequests.map((r) => (
                    <Card key={r.id}>
                      <Stack gap={8}>
                        <Cluster justify="between" align="center">
                          <Text variant="title-sm" weight="semibold" className="text-white">
                            {r.name}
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

                        <Text variant="caption" muted>
                          "{r.purpose}"
                        </Text>

                        {r.status === 'pending' && (
                          <Cluster justify="end" gap={8} className="pt-2 border-t border-white/5">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => rejectRoomRequestMutation.mutate(r.id)}
                              isLoading={rejectRoomRequestMutation.isPending}
                            >
                              Reject
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => approveRoomRequestMutation.mutate(r.id)}
                              isLoading={approveRoomRequestMutation.isPending}
                            >
                              Approve & Create
                            </Button>
                          </Cluster>
                        )}
                      </Stack>
                    </Card>
                  ))}
                </Stack>
              )}
            </Section>
          )}

          {/* TAB 3: Manage Rooms */}
          {activeTab === 'rooms' && (
            <Stack gap={24}>
              <Card>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newRoomName.trim() || !newRoomSlug.trim() || !newRoomDesc.trim()) return;
                    createRoomMutation.mutate();
                  }}
                  className="space-y-4"
                >
                  <Label variant="section">CREATE NEW ROOM</Label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="field-label mb-1.5 block">Room Name</label>
                      <input
                        type="text"
                        value={newRoomName}
                        onChange={(e) => {
                          setNewRoomName(e.target.value);
                          if (!newRoomSlug) {
                            setNewRoomSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'));
                          }
                        }}
                        placeholder="e.g. Robotics Lab"
                        className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white"
                        required
                      />
                    </div>

                    <div>
                      <label className="field-label mb-1.5 block">URL Slug</label>
                      <input
                        type="text"
                        value={newRoomSlug}
                        onChange={(e) => setNewRoomSlug(e.target.value)}
                        placeholder="e.g. robotics-lab"
                        className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white"
                        required
                      />
                    </div>
                  <div>
                    <label className="field-label mb-1.5 block">Category</label>
                    <select
                      value={newRoomCategory}
                      onChange={(e) =>
                        setNewRoomCategory(e.target.value as 'social' | 'campus' | 'requested')
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#121218] border border-white/10 text-sm text-white"
                    >
                      <option value="campus">Campus</option>
                      <option value="social">Social</option>
                      <option value="requested">Requested</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="field-label mb-1.5 block">Description</label>
                    <input
                      type="text"
                      value={newRoomDesc}
                      onChange={(e) => setNewRoomDesc(e.target.value)}
                      placeholder="Brief topic summary for channel header"
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white"
                      required
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={createRoomMutation.isPending}
                    leftIcon={<Icon icon={Plus} size={16} />}
                  >
                    Create Channel
                  </Button>
                </form>
              </Card>

              <Section gap={12}>
                <Label variant="section">ACTIVE CHANNELS ({allRooms.length})</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {allRooms.map((r) => (
                    <Card key={r.id}>
                      <Stack gap={8}>
                        <Cluster justify="between" align="center">
                          <Text variant="title-sm" weight="semibold" className="text-white">
                            {r.name}
                          </Text>
                          <Badge variant="neutral" size="sm">
                            {r.category}
                          </Badge>
                        </Cluster>
                        <Text variant="caption" muted className="line-clamp-2">
                          {r.description}
                        </Text>
                      </Stack>
                    </Card>
                  ))}
                </div>
              </Section>
            </Stack>
          )}

          {/* TAB 4: User Directory */}
          {activeTab === 'users' && (
            <Stack gap={16}>
              <div className="relative">
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search students by anonymous handle..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder-[#8E8E9A]"
                />
                <div className="absolute left-3.5 top-3 text-[#8E8E9A]">
                  <Icon icon={Search} size={16} />
                </div>
              </div>

              {isUsersLoading ? (
                <Card>
                  <Skeleton className="h-16 w-full rounded" />
                </Card>
              ) : (
                <Stack gap={8}>
                  {usersList.map((u) => (
                    <Card key={u.id}>
                      <Cluster justify="between" align="center">
                        <Cluster gap={12} align="center">
                          <Avatar name={u.handle} size="md" />
                          <div>
                            <Cluster gap={8} align="center">
                              <Text variant="ui" weight="semibold" className="text-white">
                                @{u.handle}
                              </Text>
                              <Badge
                                variant={
                                  u.status === 'banned'
                                    ? 'danger'
                                    : u.mutedUntil
                                      ? 'neutral'
                                      : 'success'
                                }
                                size="sm"
                              >
                                {u.mutedUntil ? 'MUTED' : u.status.toUpperCase()}
                              </Badge>
                            </Cluster>
                            <Text variant="caption" muted className="font-mono mt-0.5">
                              Role: {u.role}
                            </Text>
                          </div>
                        </Cluster>

                        <Cluster gap={8} align="center">
                          {!u.mutedUntil && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => muteUserMutation.mutate({ userId: u.id, hours: 24 })}
                            >
                              Mute 24h
                            </Button>
                          )}
                          {u.status !== 'banned' && (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => banUserMutation.mutate({ userId: u.id, reason: 'Severe violation' })}
                            >
                              Ban
                            </Button>
                          )}
                        </Cluster>
                      </Cluster>
                    </Card>
                  ))}
                </Stack>
              )}
            </Stack>
          )}

          {/* TAB 5: Guardrails (Protected Terms) */}
          {activeTab === 'terms' && (
            <Stack gap={16}>
              <Card>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newTerm.trim()) return;
                    addTermMutation.mutate();
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={newTerm}
                    onChange={(e) => setNewTerm(e.target.value)}
                    placeholder="Add protected faculty name or banned term..."
                    className="flex-1 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white"
                  />
                  <select
                    value={newTermKind}
                    onChange={(e) => setNewTermKind(e.target.value as 'name' | 'banned_word')}
                    className="px-3 py-2 rounded-xl bg-[#121218] border border-white/10 text-xs text-white"
                  >
                    <option value="name">Faculty Name</option>
                    <option value="banned_word">Banned Word</option>
                  </select>
                  <Button type="submit" variant="primary" size="sm">
                    Add Guardrail
                  </Button>
                </form>
              </Card>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {terms.map((t) => (
                  <Card key={t.id}>
                    <Cluster justify="between" align="center">
                      <Cluster gap={8} align="center">
                        <Text variant="ui" weight="semibold" className="text-white">
                          {t.term}
                        </Text>
                        <Badge variant="neutral" size="sm">
                          {t.kind}
                        </Badge>
                      </Cluster>
                      <button
                        type="button"
                        onClick={() => deleteTermMutation.mutate(t.id)}
                        className="p-1 text-[#8E8E9A] hover:text-[#FF5A66] transition-colors"
                      >
                        <Icon icon={Trash2} size={16} />
                      </button>
                    </Cluster>
                  </Card>
                ))}
              </div>
            </Stack>
          )}

          {/* TAB 6: Audit Log */}
          {activeTab === 'audit' && (
            <Stack gap={8}>
              {auditLogs.map((log) => (
                <Card key={log.id}>
                  <Cluster justify="between" align="center">
                    <div>
                      <Cluster gap={8} align="center">
                        <Badge variant="neutral" size="sm">
                          {log.action}
                        </Badge>
                        <Text variant="caption" muted>
                          by @{log.actorHandle}
                        </Text>
                      </Cluster>
                      <Text variant="caption" muted className="mt-1">
                        Target: {log.targetType} {log.targetId.slice(0, 8)}
                        {log.note ? ` — ${log.note}` : ''}
                      </Text>
                    </div>
                    <Text variant="caption" muted className="font-mono">
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </Text>
                  </Cluster>
                </Card>
              ))}
            </Stack>
          )}

          {/* TAB 7: Overview Stats */}
          {activeTab === 'stats' && stats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Card className="text-center">
                <Text variant="caption" muted>Verified Students</Text>
                <div className="type-title text-white font-mono mt-1">{stats.usersCount}</div>
              </Card>
              <Card className="text-center">
                <Text variant="caption" muted>Messages Sent</Text>
                <div className="type-title text-[#FF5A66] font-mono mt-1">{stats.messagesCount}</div>
              </Card>
              <Card className="text-center">
                <Text variant="caption" muted>Confessions</Text>
                <div className="type-title text-white font-mono mt-1">{stats.confessionsCount}</div>
              </Card>
              <Card className="text-center">
                <Text variant="caption" muted>Collab Projects</Text>
                <div className="type-title text-[#30D158] font-mono mt-1">{stats.collabCount}</div>
              </Card>
            </div>
          )}
        </Stack>
      </Page>
    </PageTransition>
  );
}
