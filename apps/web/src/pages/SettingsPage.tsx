import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  User,
  Shield,
  MessageSquare,
  Bell,
  HardDrive,
  RefreshCw,
  Clock,
  Eye,
  Download,
} from 'lucide-react';
import {
  Page,
  Stack,
  Cluster,
  Card,
  Text,
  Label,
  Button,
  Switch,
  Badge,
  useToast,
  Avatar,
  AvatarEditor,
  SheetModal,
  Disclaimer,
} from '../components/ui';
import { useAuth } from '../lib/auth';
import {
  type PrivacySettingsDto,
  type HandleCandidatesResponse,
  type ActiveSessionDto,
} from '@atrifiles/shared';
import { ProfileCard } from '../components/profile/ProfileCard';

type SettingsSection = 'profile' | 'privacy' | 'messages' | 'notifications' | 'account';

export function SettingsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [activeSection, setActiveSection] = useState<SettingsSection>('profile');
  const [isMobileSubScreenOpen, setIsMobileSubScreenOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<string | null>(null);
  const [isConfirmHandleOpen, setIsConfirmHandleOpen] = useState(false);

  // 1. Fetch Privacy Settings
  const { data: privacyData } = useQuery<{ ok: boolean; privacy: PrivacySettingsDto }>({
    queryKey: ['settings', 'privacy'],
    queryFn: async () => {
      const res = await fetch('/api/settings/privacy', { credentials: 'include' });
      return res.json();
    },
  });

  const [privacyState, setPrivacyState] = useState<PrivacySettingsDto>({
    profileVisibility: 'everyone',
    showKarma: true,
    showStats: true,
    showBadges: true,
    showActiveRooms: false,
    showOnlineStatus: false,
    allowDmRequests: 'everyone',
    hideNotificationPreviews: false,
  });

  useEffect(() => {
    if (privacyData?.privacy) {
      setPrivacyState(privacyData.privacy);
    }
  }, [privacyData]);

  // Privacy mutation
  const updatePrivacyMutation = useMutation({
    mutationFn: async (updated: Partial<PrivacySettingsDto>) => {
      const res = await fetch('/api/settings/privacy', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...privacyState, ...updated }),
      });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.ok) {
        queryClient.invalidateQueries({ queryKey: ['settings', 'privacy'] });
        toast.success('Privacy Updated', 'Changes applied instantly.');
      }
    },
  });

  const handlePrivacyToggle = (key: keyof PrivacySettingsDto, val: any) => {
    const next = { ...privacyState, [key]: val };
    setPrivacyState(next);
    updatePrivacyMutation.mutate(next);
  };

  // 2. Fetch Handle Candidates & Cooldown
  const { data: handleData, refetch: refetchHandles } = useQuery<HandleCandidatesResponse>({
    queryKey: ['settings', 'handle-candidates'],
    queryFn: async () => {
      const res = await fetch('/api/settings/handle/candidates', { credentials: 'include' });
      return res.json();
    },
  });

  // Handle change mutation
  const changeHandleMutation = useMutation({
    mutationFn: async (newHandle: string) => {
      const res = await fetch('/api/settings/handle/change', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newHandle }),
      });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.ok) {
        toast.success('Handle Updated', `Your new identity is @${data.handle}`);
        setIsConfirmHandleOpen(false);
        queryClient.invalidateQueries({ queryKey: ['me'] });
        queryClient.invalidateQueries({ queryKey: ['settings', 'handle-candidates'] });
        setTimeout(() => window.location.reload(), 800);
      } else {
        toast.error('Update Failed', data.error || 'Could not change handle.');
      }
    },
  });

  // 3. Fetch Active Sessions
  const { data: sessionsData, refetch: refetchSessions } = useQuery<{ ok: boolean; sessions: ActiveSessionDto[] }>({
    queryKey: ['settings', 'sessions'],
    queryFn: async () => {
      const res = await fetch('/api/settings/sessions', { credentials: 'include' });
      return res.json();
    },
  });

  const revokeSessionMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/settings/sessions/${id}`, { method: 'DELETE', credentials: 'include' });
      return res.json();
    },
    onSuccess: () => {
      refetchSessions();
      toast.success('Session Revoked', 'Device signed out.');
    },
  });

  const revokeAllMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/settings/sessions/revoke-all', { method: 'POST', credentials: 'include' });
      return res.json();
    },
    onSuccess: () => {
      refetchSessions();
      toast.success('All Sessions Terminated', 'Signed out everywhere else.');
    },
  });

  // 4. Data export
  const exportDataMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/settings/data-export', { method: 'POST', credentials: 'include' });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.ok) {
        // Trigger browser download
        const blob = new Blob([JSON.stringify(data.data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `atria_archive_${user?.handle || 'data'}.json`;
        a.click();
        toast.success('Archive Export Ready', 'Your JSON data archive downloaded.');
      }
    },
  });

  const navItems = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'privacy', label: 'Privacy', icon: Shield },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'account', label: 'Data & Account', icon: HardDrive },
  ] as const;

  const renderSectionContent = () => {
    switch (activeSection) {
      case 'profile':
        return (
          <Stack gap={24}>
            {/* Avatar Section */}
            <Card elevation={1}>
              <Cluster justify="between" align="center">
                <Cluster gap={16} align="center">
                  <Avatar name={user?.handle || 'Operative'} size="lg" />
                  <div>
                    <Text variant="ui" weight="semibold" className="text-white">
                      Generative Terminal Avatar
                    </Text>
                    <Text variant="caption" muted>
                      Customizable Boring-Avatar matched to underground red/black tokens.
                    </Text>
                  </div>
                </Cluster>
                <Button variant="outline" size="sm" onClick={() => setIsEditorOpen(true)}>
                  Customize
                </Button>
              </Cluster>
            </Card>

            {/* Handle Reroll Section */}
            <Card elevation={1}>
              <Stack gap={16}>
                <div>
                  <Text variant="ui" weight="semibold" className="text-white">
                    Pseudonym Handle
                  </Text>
                  <Text variant="caption" muted>
                    Change your anonymous identity once every 7 days. Your old handle is reserved for 30 days.
                  </Text>
                </div>

                <div className="p-4 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="type-caption font-mono text-[#8E8E9A]">CURRENT:</span>
                    <span className="type-title font-mono font-bold text-white">@{user?.handle}</span>
                  </div>

                  {!handleData?.canChangeNow && handleData?.nextAvailableAt && (
                    <div className="flex items-center gap-1.5 text-xs font-mono text-[#FFD60A]">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Cooldown active until {new Date(handleData.nextAvailableAt).toLocaleDateString()}</span>
                    </div>
                  )}
                </div>

                {handleData?.canChangeNow ? (
                  <div className="flex flex-col gap-3 pt-2">
                    <Cluster justify="between" align="center">
                      <Label variant="section">GENERATED CANDIDATES</Label>
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                        onClick={() => refetchHandles()}
                      >
                        New Candidates
                      </Button>
                    </Cluster>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {handleData?.candidates?.map((candidate) => (
                        <button
                          key={candidate}
                          type="button"
                          onClick={() => {
                            setSelectedCandidate(candidate);
                            setIsConfirmHandleOpen(true);
                          }}
                          className="p-3 rounded-xl border border-white/10 bg-white/[0.02] hover:bg-[#E5202F]/10 hover:border-[#E5202F]/50 text-left transition-all cursor-pointer flex flex-col gap-1"
                        >
                          <span className="type-ui font-mono font-bold text-white">@{candidate}</span>
                          <span className="text-xs text-[#8E8E9A]">Select & Lock →</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <Text variant="caption" muted className="font-mono">
                    Name change locked by 7-day protocol cooldown.
                  </Text>
                )}
              </Stack>
            </Card>
          </Stack>
        );

      case 'privacy':
        return (
          <Stack gap={16}>
            <Card elevation={1}>
              <Cluster justify="between" align="center">
                <div>
                  <Text variant="ui" weight="semibold" className="text-white">
                    Profile Visibility Mode
                  </Text>
                  <Text variant="caption" muted>
                    When hidden, other operatives only see your avatar and handle without details.
                  </Text>
                </div>
                <select
                  value={privacyState.profileVisibility}
                  onChange={(e) => handlePrivacyToggle('profileVisibility', e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-[#07070A] border border-white/20 text-xs font-mono text-white"
                >
                  <option value="everyone">Everyone</option>
                  <option value="hidden">Hide My Details</option>
                </select>
              </Cluster>
            </Card>

            <Card elevation={1}>
              <Cluster justify="between" align="center">
                <div>
                  <Text variant="ui" weight="semibold" className="text-white">
                    Show Public Karma
                  </Text>
                  <Text variant="caption" muted>
                    Display total karma score on your hover card and full profile.
                  </Text>
                </div>
                <Switch
                  checked={privacyState.showKarma}
                  onChange={(val) => handlePrivacyToggle('showKarma', val)}
                />
              </Cluster>
            </Card>

            <Card elevation={1}>
              <Cluster justify="between" align="center">
                <div>
                  <Text variant="ui" weight="semibold" className="text-white">
                    Show Stats & Activity
                  </Text>
                  <Text variant="caption" muted>
                    Share message count and active streak metrics with campus members.
                  </Text>
                </div>
                <Switch
                  checked={privacyState.showStats}
                  onChange={(val) => handlePrivacyToggle('showStats', val)}
                />
              </Cluster>
            </Card>

            <Card elevation={1}>
              <Cluster justify="between" align="center">
                <div>
                  <Text variant="ui" weight="semibold" className="text-white">
                    Show Channel Memberships
                  </Text>
                  <Text variant="caption" muted>
                    List active chat rooms you participate in.
                  </Text>
                </div>
                <Switch
                  checked={privacyState.showActiveRooms}
                  onChange={(val) => handlePrivacyToggle('showActiveRooms', val)}
                />
              </Cluster>
            </Card>

            <div className="pt-2">
              <Button
                variant="outline"
                leftIcon={<Eye className="w-4 h-4" />}
                onClick={() => setIsPreviewOpen(true)}
              >
                Preview How Others See My Profile
              </Button>
            </div>
          </Stack>
        );

      case 'messages':
        return (
          <Stack gap={16}>
            <Card elevation={1}>
              <Cluster justify="between" align="center">
                <div>
                  <Text variant="ui" weight="semibold" className="text-white">
                    Direct Message Requests
                  </Text>
                  <Text variant="caption" muted>
                    Control who is permitted to dispatch direct private communication requests.
                  </Text>
                </div>
                <select
                  value={privacyState.allowDmRequests}
                  onChange={(e) => handlePrivacyToggle('allowDmRequests', e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-[#07070A] border border-white/20 text-xs font-mono text-white"
                >
                  <option value="everyone">Everyone</option>
                  <option value="nobody">Nobody</option>
                </select>
              </Cluster>
            </Card>

            <Card elevation={1}>
              <Cluster justify="between" align="center">
                <div>
                  <Text variant="ui" weight="semibold" className="text-white">
                    Hide Notification Previews
                  </Text>
                  <Text variant="caption" muted>
                    Suppress message body text in device push notification banners.
                  </Text>
                </div>
                <Switch
                  checked={privacyState.hideNotificationPreviews}
                  onChange={(val) => handlePrivacyToggle('hideNotificationPreviews', val)}
                />
              </Cluster>
            </Card>
          </Stack>
        );

      case 'notifications':
        return (
          <Stack gap={16}>
            <Card elevation={1}>
              <Stack gap={8}>
                <Text variant="ui" weight="semibold" className="text-white">
                  Push & Quiet Hours Protocol
                </Text>
                <Text variant="caption" muted>
                  Quiet hours and per-room alert preferences are managed on your dashboard.
                </Text>
                <Button variant="outline" size="sm" onClick={() => navigate('/me')} className="w-fit mt-2">
                  Go to Activity Dashboard →
                </Button>
              </Stack>
            </Card>
          </Stack>
        );

      case 'account':
        return (
          <Stack gap={24}>
            {/* Download Data */}
            <Card elevation={1}>
              <Stack gap={8}>
                <Text variant="ui" weight="semibold" className="text-white">
                  Download Personal Archive
                </Text>
                <Text variant="caption" muted>
                  Export an asynchronous JSON package containing your handle history, karma ledger, and contributions.
                </Text>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Download className="w-4 h-4" />}
                  onClick={() => exportDataMutation.mutate()}
                  isLoading={exportDataMutation.isPending}
                  className="w-fit mt-2"
                >
                  Export Data JSON
                </Button>
              </Stack>
            </Card>

            {/* Active Sessions */}
            <Card elevation={1}>
              <Stack gap={16}>
                <Cluster justify="between" align="center">
                  <div>
                    <Text variant="ui" weight="semibold" className="text-white">
                      Active Terminal Sessions
                    </Text>
                    <Text variant="caption" muted>
                      Devices currently authorized to access this operative identity.
                    </Text>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => revokeAllMutation.mutate()}
                    isLoading={revokeAllMutation.isPending}
                  >
                    Sign Out Everywhere Else
                  </Button>
                </Cluster>

                <Stack gap={8}>
                  {sessionsData?.sessions?.map((s) => (
                    <div
                      key={s.id}
                      className="p-3 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="type-ui text-white font-mono">{s.label || 'Web Client'}</span>
                          {s.isCurrent && (
                            <Badge variant="accent" size="sm">
                              CURRENT
                            </Badge>
                          )}
                        </div>
                        <span className="type-caption text-[#8E8E9A] font-mono">
                          Last used {new Date(s.lastUsedAt).toLocaleTimeString()}
                        </span>
                      </div>

                      {!s.isCurrent && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => revokeSessionMutation.mutate(s.id)}
                        >
                          Revoke
                        </Button>
                      )}
                    </div>
                  ))}
                </Stack>
              </Stack>
            </Card>
          </Stack>
        );
    }
  };

  return (
    <Page maxWidth="960" className="py-8">
      <Stack gap={24}>
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <span className="section-label-accent">TERMINAL CONFIGURATION</span>
            <h1 className="type-h1 text-white">Settings & Privacy</h1>
          </div>
        </div>

        {/* Desktop Layout: Sidebar Tabs + Content */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Navigation Column */}
          <div className="hidden md:flex flex-col gap-1.5">
            {navItems.map((item) => {
              const IconComp = item.icon;
              const isSelected = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`px-4 py-3 rounded-xl flex items-center gap-3 text-xs font-mono font-semibold transition-all cursor-pointer text-left ${
                    isSelected
                      ? 'bg-[#E5202F]/15 border border-[#E5202F]/50 text-white'
                      : 'border border-transparent text-[#8E8E9A] hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <IconComp className={`w-4 h-4 ${isSelected ? 'text-[#E5202F]' : ''}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Mobile Navigation List (Visible on phones) */}
          <div className="flex md:hidden flex-col gap-2">
            {navItems.map((item) => {
              const IconComp = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setIsMobileSubScreenOpen(true);
                  }}
                  className="p-4 rounded-xl bg-white/[0.02] border border-white/10 flex items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <IconComp className="w-4 h-4 text-[#E5202F]" />
                    <span className="type-ui font-mono text-white">{item.label}</span>
                  </div>
                  <span className="text-xs text-[#8E8E9A]">→</span>
                </button>
              );
            })}
          </div>

          {/* Content Column (Desktop) */}
          <div className="hidden md:block md:col-span-3">
            {renderSectionContent()}
          </div>
        </div>

        {/* Mobile Sub-screen Modal */}
        <SheetModal
          isOpen={isMobileSubScreenOpen}
          onClose={() => setIsMobileSubScreenOpen(false)}
          title={navItems.find((n) => n.id === activeSection)?.label || 'Settings'}
        >
          <div className="p-4">{renderSectionContent()}</div>
        </SheetModal>

        {/* Profile Preview Sheet Modal */}
        <SheetModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          title="Public Profile Preview"
        >
          <div className="p-4">
            <ProfileCard handle={user?.handle || 'Operative'} isSheet={true} />
          </div>
        </SheetModal>

        {/* Avatar Customizer Sheet */}
        <SheetModal
          isOpen={isEditorOpen}
          onClose={() => setIsEditorOpen(false)}
          title="Customize Avatar"
        >
          <div className="p-4">
            <AvatarEditor
              handle={user?.handle || 'Operative'}
              initialConfig={user?.avatarConfig}
              onSave={async (cfg) => {
                await fetch('/api/users/me/avatar', {
                  method: 'PUT',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ avatarConfig: cfg }),
                });
                toast.success('Avatar Saved', 'New design active.');
                setIsEditorOpen(false);
              }}
              onCancel={() => setIsEditorOpen(false)}
            />
          </div>
        </SheetModal>

        {/* Confirm Handle Change Modal */}
        <SheetModal
          isOpen={isConfirmHandleOpen}
          onClose={() => setIsConfirmHandleOpen(false)}
          title="Confirm Handle Lock"
        >
          <div className="p-4 flex flex-col gap-4">
            <div className="p-3 rounded-xl bg-[#FFD60A]/10 border border-[#FFD60A]/30 text-xs font-mono text-[#FFD60A]">
              You cannot change your name again for 7 days. Your old handle will disappear from past messages and stay reserved for 30 days.
            </div>
            <div className="text-center py-2">
              <span className="type-caption text-[#8E8E9A]">New Handle:</span>
              <div className="type-h1 font-mono font-bold text-white">@{selectedCandidate}</div>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="ghost" onClick={() => setIsConfirmHandleOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => selectedCandidate && changeHandleMutation.mutate(selectedCandidate)}
                isLoading={changeHandleMutation.isPending}
              >
                Confirm & Lock
              </Button>
            </div>
          </div>
        </SheetModal>

        {/* Footer Disclaimer & Build Stamp */}
        <div className="pt-6 border-t border-white/10 space-y-3">
          <Disclaimer variant="full" />
          <div className="flex items-center justify-between text-[11px] font-mono text-[#8E8E9A] pt-2">
            <span>AtriaFiles &bull; Production v1.2.0</span>
            <span>Build: <strong className="text-white">543c92b</strong></span>
          </div>
        </div>
      </Stack>
    </Page>
  );
}
