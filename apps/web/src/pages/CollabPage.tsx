import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Inbox,
  Briefcase,
  Edit2,
  Users,
  MessageSquare,
  UserMinus,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import {
  Button,
  Badge,
  PageTransition,
  Page,
  Section,
  Stack,
  PageHeader,
  SheetModal,
  Input,
  Textarea,
  useToast,
  SegmentedControl,
  Avatar,
  ContextMenu,
  type ContextMenuItem,
  AmbientBackground,
} from '../components/ui';
import { FormField, ChipInput } from '../components/ui/FormControls';
import {
  COLLAB_CATEGORIES,
  COLLAB_MEETING_MODES,
  APP_ROUTES,
  type CollabProfileDto,
  type CollabPostDto,
  type CollabRequestDto,
  type CollabMemberDto,
} from '@atrifiles/shared';

const CAMPUS_BRANCHES = [
  'Computer Science',
  'Information Science',
  'Electronics & Comm',
  'Mechanical',
  'Civil',
  'AI & ML',
] as const;

export function CollabPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'explore' | 'my-projects'>('explore');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [requestTargetPost, setRequestTargetPost] = useState<CollabPostDto | null>(null);
  const [requestNote, setRequestNote] = useState('');
  const [activeRequestsPostId, setActiveRequestsPostId] = useState<string | null>(null);
  const [activeManagePost, setActiveManagePost] = useState<CollabPostDto | null>(null);
  const [deleteConfirmPost, setDeleteConfirmPost] = useState<CollabPostDto | null>(null);
  const [contextMenuState, setContextMenuState] = useState<{
    isOpen: boolean;
    position: { x: number; y: number };
    post: CollabPostDto | null;
  }>({
    isOpen: false,
    position: { x: 0, y: 0 },
    post: null,
  });

  const handleCardContextMenu = (e: React.MouseEvent, post: CollabPostDto) => {
    const sel = window.getSelection()?.toString().trim();
    if (sel && sel.length > 0) return; // Allow natural text copy

    e.preventDefault();
    setContextMenuState({
      isOpen: true,
      position: { x: e.clientX, y: e.clientY },
      post,
    });
  };

  // Profile Form State
  const [profileName, setProfileName] = useState('');
  const [profileSemester, setProfileSemester] = useState(1);
  const [profileBranch, setProfileBranch] = useState<string>(CAMPUS_BRANCHES[0]);
  const [profileSkills, setProfileSkills] = useState<string[]>([]);

  // Post Form State
  const [postTitle, setPostTitle] = useState('');
  const [postDesc, setPostDesc] = useState('');
  const [postCategory, setPostCategory] = useState<string>(COLLAB_CATEGORIES[0]);
  const [postSemester, setPostSemester] = useState(1);
  const [postBranch, setPostBranch] = useState<string>(CAMPUS_BRANCHES[0]);
  const [postMode, setPostMode] = useState<string>(COLLAB_MEETING_MODES[0]);
  const [postTags, setPostTags] = useState<string[]>([]);
  const [postSpots, setPostSpots] = useState(3);
  const [postDeadlineDays] = useState(30);

  // Category Filter State
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // 1. Fetch Separate Collab Profile
  const { data: profileData } = useQuery<{
    ok: boolean;
    profile: CollabProfileDto | null;
  }>({
    queryKey: ['collab', 'profile'],
    queryFn: async () => {
      const res = await fetch('/api/collab/profile', { credentials: 'include' });
      return res.json();
    },
    staleTime: 60_000,
  });

  const myProfile = profileData?.profile;

  // Initialize profile form
  useEffect(() => {
    if (myProfile) {
      setProfileName(myProfile.displayName);
      setProfileSemester(myProfile.semester);
      setProfileBranch(myProfile.branch);
      setProfileSkills(myProfile.skills);
    }
  }, [myProfile]);

  // 2. Fetch Public Collab Projects
  const { data: postsData, isLoading: isLoadingPosts } = useQuery<{
    ok: boolean;
    posts: CollabPostDto[];
  }>({
    queryKey: ['collab', 'posts'],
    queryFn: async () => {
      const res = await fetch('/api/collab/posts', { credentials: 'include' });
      return res.json();
    },
    staleTime: 30_000,
  });

  // 3. Fetch Incoming Requests for Selected Post
  const { data: requestsData, isLoading: isLoadingRequests } = useQuery<{
    ok: boolean;
    requests: CollabRequestDto[];
  }>({
    queryKey: ['collab', 'requests', activeRequestsPostId],
    queryFn: async () => {
      if (!activeRequestsPostId) return { ok: true, requests: [] };
      const res = await fetch(`/api/collab/posts/${activeRequestsPostId}/requests`, { credentials: 'include' });
      return res.json();
    },
    enabled: Boolean(activeRequestsPostId),
  });

  // 4. Fetch Squad Members for Manage Modal
  const { data: membersData, isLoading: isLoadingMembers } = useQuery<{
    ok: boolean;
    members: CollabMemberDto[];
  }>({
    queryKey: ['collab', 'members', activeManagePost?.id],
    queryFn: async () => {
      if (!activeManagePost?.id) return { ok: true, members: [] };
      const res = await fetch(`/api/collab/posts/${activeManagePost.id}/members`, { credentials: 'include' });
      return res.json();
    },
    enabled: Boolean(activeManagePost?.id),
  });

  // Mutations
  const saveProfileMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/collab/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          displayName: profileName.trim(),
          semester: profileSemester,
          branch: profileBranch,
          skills: profileSkills,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save profile');
      return data;
    },
    onSuccess: () => {
      toast.success('Identity Updated', 'Your separate collab persona has been updated.');
      setIsProfileModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['collab', 'profile'] });
    },
    onError: (err: any) => {
      toast.danger('Profile Error', err.message);
    },
  });

  const createPostMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/collab/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: postTitle.trim(),
          description: postDesc.trim(),
          category: postCategory,
          semester: postSemester,
          branch: postBranch,
          meetingMode: postMode,
          tags: postTags,
          spotsTotal: postSpots,
          deadlineDays: postDeadlineDays,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create project');
      return data;
    },
    onSuccess: () => {
      toast.success('Squad Created', 'Project posted! Private group workspace created.');
      setIsCreateModalOpen(false);
      setPostTitle('');
      setPostDesc('');
      setPostTags([]);
      queryClient.invalidateQueries({ queryKey: ['collab', 'posts'] });
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
    },
    onError: (err: any) => {
      toast.danger('Creation Failed', err.message);
    },
  });

  const sendRequestMutation = useMutation({
    mutationFn: async () => {
      if (!requestTargetPost) return;
      const res = await fetch(`/api/collab/posts/${requestTargetPost.id}/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ note: requestNote.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send request');
      return data;
    },
    onSuccess: () => {
      toast.success('Request Sent', 'Your request has been submitted to the host.');
      setRequestTargetPost(null);
      setRequestNote('');
      queryClient.invalidateQueries({ queryKey: ['collab', 'posts'] });
    },
    onError: (err: any) => {
      toast.danger('Request Failed', err.message);
    },
  });

  const acceptRequestMutation = useMutation({
    mutationFn: async (reqId: string) => {
      const res = await fetch(`/api/collab/requests/${reqId}/accept`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to accept');
      return data;
    },
    onSuccess: () => {
      toast.success('Member Accepted', 'Squad member added to private group workspace.');
      queryClient.invalidateQueries({ queryKey: ['collab', 'requests'] });
      queryClient.invalidateQueries({ queryKey: ['collab', 'posts'] });
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
    },
    onError: (err: any) => {
      toast.danger('Accept Failed', err.message);
    },
  });

  const declineRequestMutation = useMutation({
    mutationFn: async (reqId: string) => {
      const res = await fetch(`/api/collab/requests/${reqId}/decline`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to decline request');
      return data;
    },
    onSuccess: () => {
      toast.info('Request Declined', 'Join request was declined.');
      queryClient.invalidateQueries({ queryKey: ['collab', 'requests'] });
      queryClient.invalidateQueries({ queryKey: ['collab', 'posts'] });
    },
    onError: (err: any) => {
      toast.danger('Decline Failed', err.message);
    },
  });

  const kickMemberMutation = useMutation({
    mutationFn: async ({ postId, profileId }: { postId: string; profileId: string }) => {
      const res = await fetch(`/api/collab/posts/${postId}/kick`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ profileId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to remove member');
      return data;
    },
    onSuccess: () => {
      toast.success('Member Removed', 'Squad member was removed from the team and workspace.');
      queryClient.invalidateQueries({ queryKey: ['collab', 'members'] });
      queryClient.invalidateQueries({ queryKey: ['collab', 'posts'] });
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
    },
    onError: (err: any) => {
      toast.danger('Action Failed', err.message);
    },
  });

  const deletePostMutation = useMutation({
    mutationFn: async (postId: string) => {
      const res = await fetch(`/api/collab/posts/${postId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete project');
      return data;
    },
    onSuccess: () => {
      toast.success('Project Deleted', 'Project listing and squad workspace removed.');
      setDeleteConfirmPost(null);
      setActiveManagePost(null);
      queryClient.invalidateQueries({ queryKey: ['collab', 'posts'] });
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
    },
    onError: (err: any) => {
      toast.danger('Delete Failed', err.message);
    },
  });

  const contextMenuItems: ContextMenuItem[] = useMemo(() => {
    const post = contextMenuState.post;
    if (!post) return [];

    const items: ContextMenuItem[] = [];

    if (post.isCreator || post.isMember) {
      items.push({
        id: 'open-chat',
        label: 'Open Squad Workspace',
        icon: MessageSquare,
        onClick: () => {
          if (post.threadRoomSlug) {
            navigate(APP_ROUTES.room(post.threadRoomSlug));
          }
        },
      });
    }

    if (post.isCreator) {
      items.push({
        id: 'manage-squad',
        label: `Manage Squad (${post.spotsTaken}/${post.spotsTotal})`,
        icon: Users,
        onClick: () => setActiveManagePost(post),
      });

      items.push({
        id: 'view-requests',
        label: 'Incoming Join Requests',
        icon: Inbox,
        onClick: () => setActiveRequestsPostId(post.id),
      });

      items.push({
        id: 'delete-project',
        label: 'Delete Project Listing',
        icon: Trash2,
        danger: true,
        onClick: () => setDeleteConfirmPost(post),
      });
    } else if (!post.isMember && !post.hasRequested && post.spotsLeft > 0) {
      items.push({
        id: 'request-join',
        label: 'Request to Join Squad',
        icon: Plus,
        onClick: () => handleStartRequest(post),
      });
    }

    return items;
  }, [contextMenuState.post, navigate]);

  const handleStartPost = () => {
    if (!myProfile) {
      setIsProfileModalOpen(true);
      return;
    }
    setPostSemester(myProfile.semester);
    setPostBranch(myProfile.branch);
    setIsCreateModalOpen(true);
  };

  const handleStartRequest = (post: CollabPostDto) => {
    if (!myProfile) {
      setIsProfileModalOpen(true);
      return;
    }
    setRequestTargetPost(post);
  };

  const allPosts = postsData?.posts || [];
  const myProjects = allPosts.filter((p) => p.isCreator || p.isMember);
  const filteredPosts = (activeTab === 'explore' ? allPosts : myProjects).filter((p) => {
    if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
    return true;
  });

  return (
    <PageTransition>
      <AmbientBackground intensity="low" />
      <Page maxWidth="960" className="relative z-10 text-left font-sans">
        <Stack gap={24}>
          {/* Header */}
          <PageHeader
            eyebrow="TEAM FORMATION & SQUADS"
            title="Project Collab"
            description="Find squad members for hackathons, study groups, projects, and research."
            actions={
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                  onClick={() => setIsProfileModalOpen(true)}
                  className="cursor-pointer"
                >
                  {myProfile ? 'Edit Identity' : 'Set Identity'}
                </Button>

                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={handleStartPost}
                  className="cursor-pointer shadow-[0_0_12px_rgba(255,59,71,0.3)]"
                >
                  Post a Project
                </Button>
              </div>
            }
          />

          {/* Active Persona Banner */}
          {myProfile && (
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3 text-xs backdrop-blur-xl">
              <div className="flex items-center gap-2.5">
                <Avatar name={myProfile.displayName} size="sm" className="w-7 h-7" />
                <div>
                  <span className="font-bold text-white block">
                    {myProfile.displayName}
                  </span>
                  <span className="text-[11px] text-[#8E8E9A]">
                    Sem {myProfile.semester} &bull; {myProfile.branch} {myProfile.skills?.length ? `(${myProfile.skills.join(', ')})` : ''}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(true)}
                className="text-xs text-[#FF5A66] hover:underline flex items-center gap-1 font-semibold cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>
          )}

          {/* View Tab Switcher */}
          <div className="flex items-center justify-between gap-3">
            <SegmentedControl
              options={[
                { value: 'explore', label: 'Explore Squads' },
                { value: 'my-projects', label: `My Squads (${myProjects.length})` },
              ]}
              value={activeTab}
              onChange={(val) => setActiveTab(val as any)}
              ariaLabel="Collab view selector"
            />
          </div>

          {/* My Squads Quick Action Banner */}
          {activeTab === 'my-projects' && myProjects.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-[#FF3B47]/10 border border-[#FF3B47]/25 flex items-center justify-between gap-3 text-xs backdrop-blur-xl">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="w-4 h-4 text-[#FF5A66] shrink-0" />
                <span className="text-white">
                  You have <strong>{myProjects.length} active squad workspace{myProjects.length === 1 ? '' : 's'}</strong>. Click <strong>"Open Squad Chat"</strong> to collaborate in real-time or start a voice call.
                </span>
              </div>
            </div>
          )}

          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {['All', ...COLLAB_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#FF3B47]/20 border border-[#FF3B47]/50 text-white shadow-[0_0_10px_rgba(255,59,71,0.2)]'
                    : 'bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 text-[#8E8E9A] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Projects Feed */}
          <Section>
            {isLoadingPosts ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 animate-pulse h-36" />
                ))}
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className="p-12 text-center rounded-2xl bg-white/[0.02] border border-white/5 space-y-3">
                <Briefcase className="w-10 h-10 text-[#8E8E9A] mx-auto opacity-50" />
                <p className="text-base font-semibold text-white">No projects found</p>
                <p className="text-xs text-[#8E8E9A] max-w-sm mx-auto">
                  {activeTab === 'my-projects'
                    ? "You haven't posted or joined any project squads yet."
                    : 'No projects posted in this category yet. Be the first to build a squad!'}
                </p>
                <Button variant="primary" size="sm" onClick={handleStartPost}>
                  Post a Project
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredPosts.map((post) => {
                  const hasSpots = post.spotsLeft > 0;

                  return (
                    <div
                      key={post.id}
                      onContextMenu={(e) => handleCardContextMenu(e, post)}
                      className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-white/20 transition-all text-left space-y-4 backdrop-blur-xl shadow-lg relative group"
                    >
                      {/* Top Header Line */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="accent" size="sm">
                              {post.category}
                            </Badge>
                            <Badge variant={hasSpots ? 'neutral' : 'warning'} size="sm">
                              {hasSpots ? `${post.spotsLeft} spot${post.spotsLeft === 1 ? '' : 's'} left` : 'Squad Full'}
                            </Badge>
                            {post.isCreator && (
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#FF3B47]/20 border border-[#FF3B47]/40 text-[#FF5A66] font-bold">
                                HOST
                              </span>
                            )}
                            {post.isMember && !post.isCreator && (
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#30D158]/20 border border-[#30D158]/40 text-[#30D158] font-bold">
                                MEMBER
                              </span>
                            )}
                          </div>
                          <h3 className="text-base sm:text-lg font-bold text-white font-sans mt-1">
                            {post.title}
                          </h3>
                        </div>

                        {/* Open Workspace Chat & Voice Link */}
                        {(post.isCreator || post.isMember) && (
                          <Link
                            to={APP_ROUTES.room(post.threadRoomSlug || `collab_${post.id.substring(0, 8)}`)}
                            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#FF3B47]/25 to-[#FF3B47]/15 hover:from-[#FF3B47]/35 hover:to-[#FF3B47]/25 border border-[#FF3B47]/40 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-[0_0_14px_rgba(255,59,71,0.2)] shrink-0 active:scale-95"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-[#FF5A66]" />
                            <span>Open Squad Chat</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>

                      {/* Description Body */}
                      <p className="text-xs sm:text-sm text-[#ECECF1] leading-relaxed font-sans select-text whitespace-pre-wrap">
                        {post.description}
                      </p>

                      {/* Tags */}
                      {post.tags && post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {post.tags.map((t) => (
                            <span
                              key={t}
                              className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/5 text-[10px] font-mono text-[#ECECF1]"
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Footer Row */}
                      <div className="pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[11px] text-[#8E8E9A] font-sans">
                          {post.postedByLabel} &bull; {post.meetingMode}
                        </span>

                        <div className="flex items-center gap-2">
                          {post.isCreator ? (
                            <>
                              <Link
                                to={APP_ROUTES.room(post.threadRoomSlug || `collab_${post.id.substring(0, 8)}`)}
                                className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white text-xs font-semibold flex items-center gap-1.5 transition-all"
                              >
                                <MessageSquare className="w-3.5 h-3.5 text-[#FF5A66]" />
                                <span>Chat & Voice</span>
                              </Link>

                              <Button
                                variant="secondary"
                                size="sm"
                                leftIcon={<Users className="w-3.5 h-3.5" />}
                                onClick={() => setActiveManagePost(post)}
                                className="text-xs cursor-pointer"
                              >
                                Squad ({post.spotsTaken}/{post.spotsTotal})
                              </Button>

                              <Button
                                variant="secondary"
                                size="sm"
                                leftIcon={<Inbox className="w-3.5 h-3.5" />}
                                onClick={() => setActiveRequestsPostId(post.id)}
                                className="text-xs cursor-pointer"
                              >
                                Requests
                              </Button>

                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setDeleteConfirmPost(post)}
                                className="text-xs text-[#FF5A66] hover:bg-[#FF3B47]/10 p-2 cursor-pointer"
                                title="Delete Project Listing"
                                aria-label="Delete Project Listing"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </>
                          ) : post.isMember ? (
                            <Link
                              to={APP_ROUTES.room(post.threadRoomSlug || `collab_${post.id.substring(0, 8)}`)}
                              className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white text-xs font-semibold flex items-center gap-1.5 transition-all"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-[#30D158]" />
                              <span>Open Squad Chat</span>
                            </Link>
                          ) : post.hasRequested ? (
                            <span className="text-xs text-[#8E8E9A] font-semibold">
                              Request Pending
                            </span>
                          ) : hasSpots ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleStartRequest(post)}
                              className="text-xs shrink-0 shadow-[0_0_12px_rgba(255,59,71,0.3)] cursor-pointer"
                            >
                              Request to Join
                            </Button>
                          ) : (
                            <span className="text-xs text-[#8E8E9A]">Full</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Section>
        </Stack>
      </Page>

      {/* 1. Collab Persona Setup Modal */}
      <SheetModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        title={myProfile ? 'Edit Collab Identity' : 'Create Collab Identity'}
        description="Your separate persona for group projects. Never shows your main username."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveProfileMutation.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Display Name" required helperText="A friendly pseudonym for project teams.">
            <Input
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="e.g. Alex DroneLead"
              required
              maxLength={24}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Semester">
              <select
                value={profileSemester}
                onChange={(e) => setProfileSemester(parseInt(e.target.value, 10))}
                className="w-full h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans focus:border-[#FF3B47] outline-none"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s} className="bg-[#121218] text-white">
                    Semester {s}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Department / Branch">
              <select
                value={profileBranch}
                onChange={(e) => setProfileBranch(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans focus:border-[#FF3B47] outline-none"
              >
                {CAMPUS_BRANCHES.map((b) => (
                  <option key={b} value={b} className="bg-[#121218] text-white">
                    {b}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Skills / Tags" helperText="Press Enter after each skill (e.g. ROS, React, C++)">
            <ChipInput tags={profileSkills} onChange={setProfileSkills} maxTags={6} placeholder="Add a skill..." />
          </FormField>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={saveProfileMutation.isPending}
            disabled={!profileName.trim()}
            className="w-full"
          >
            Save Collab Identity
          </Button>
        </form>
      </SheetModal>

      {/* 2. Create Project Modal */}
      <SheetModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Post a Project Listing"
        description="Propose a project or hackathon team and form your squad."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createPostMutation.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Project Title" required>
            <Input
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="e.g. Autonomous Campus Delivery Drone"
              required
              maxLength={80}
            />
          </FormField>

          <FormField label="Description & Roles" required helperText="Describe the project goal, what roles you need, and the tech stack.">
            <Textarea
              rows={4}
              value={postDesc}
              onChange={(e) => setPostDesc(e.target.value)}
              placeholder="Building an aerial rover for intra-campus delivery. Looking for embedded C++ and flight controller developers."
              required
              maxLength={1000}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Category">
              <select
                value={postCategory}
                onChange={(e) => setPostCategory(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans focus:border-[#FF3B47] outline-none"
              >
                {COLLAB_CATEGORIES.map((c) => (
                  <option key={c} value={c} className="bg-[#121218] text-white">
                    {c}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Meeting Mode">
              <select
                value={postMode}
                onChange={(e) => setPostMode(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans focus:border-[#FF3B47] outline-none"
              >
                {COLLAB_MEETING_MODES.map((m) => (
                  <option key={m} value={m} className="bg-[#121218] text-white">
                    {m}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Spots to Fill" helperText="Total team members excluding you.">
            <select
              value={postSpots}
              onChange={(e) => setPostSpots(parseInt(e.target.value, 10))}
              className="w-full h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans focus:border-[#FF3B47] outline-none"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n} className="bg-[#121218] text-white">
                  {n} member{n > 1 ? 's' : ''} needed
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Tech Stack / Tags">
            <ChipInput tags={postTags} onChange={setPostTags} maxTags={5} placeholder="e.g. python, ros, cad" />
          </FormField>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={createPostMutation.isPending}
            disabled={!postTitle.trim() || !postDesc.trim()}
            className="w-full shadow-[0_0_16px_rgba(255,59,71,0.35)]"
          >
            Create Squad & Workspace
          </Button>
        </form>
      </SheetModal>

      {/* 3. Request to Join Modal */}
      <SheetModal
        isOpen={Boolean(requestTargetPost)}
        onClose={() => setRequestTargetPost(null)}
        title="Request to Join Squad"
        description={requestTargetPost ? `Apply for "${requestTargetPost.title}"` : ''}
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Avatar name={myProfile?.displayName || 'Student'} size="xs" />
                <span className="text-white font-bold">
                  Appearing as: {myProfile?.displayName || 'Student'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(true)}
                className="text-xs text-[#FF5A66] hover:underline flex items-center gap-1 font-semibold cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Change</span>
              </button>
            </div>
            <span className="text-[#8E8E9A] block">
              Sem {myProfile?.semester} &bull; {myProfile?.branch} {myProfile?.skills?.length ? `(${myProfile.skills.join(', ')})` : ''}
            </span>
          </div>

          <FormField label="Note to Host" optional helperText="Share what part you want to build or your relevant skills (max 200 chars).">
            <Textarea
              rows={3}
              placeholder="e.g. I have experience with ROS telemetry and would love to build the ground station."
              value={requestNote}
              onChange={(e) => setRequestNote(e.target.value)}
              maxLength={200}
            />
          </FormField>

          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={() => sendRequestMutation.mutate()}
            isLoading={sendRequestMutation.isPending}
            className="w-full shadow-[0_0_16px_rgba(255,59,71,0.35)] cursor-pointer"
          >
            Send Join Request
          </Button>
        </div>
      </SheetModal>

      {/* 4. Host Manage Incoming Requests Modal */}
      <SheetModal
        isOpen={Boolean(activeRequestsPostId)}
        onClose={() => setActiveRequestsPostId(null)}
        title="Incoming Join Requests"
        description="Accept or decline applications for your project squad."
      >
        <div className="space-y-3">
          {isLoadingRequests ? (
            <p className="text-xs text-[#8E8E9A] text-center py-6">Loading requests...</p>
          ) : (requestsData?.requests || []).length === 0 ? (
            <p className="text-xs text-[#8E8E9A] text-center py-6">No pending join requests.</p>
          ) : (
            (requestsData?.requests || []).map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5 text-left text-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Avatar name={req.requesterProfile.displayName} size="sm" />
                    <div>
                      <span className="font-bold text-white block">
                        {req.requesterProfile.displayName}
                      </span>
                      <span className="text-[10px] text-[#8E8E9A]">
                        Sem {req.requesterProfile.semester} &bull; {req.requesterProfile.branch}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => acceptRequestMutation.mutate(req.id)}
                      isLoading={acceptRequestMutation.isPending}
                      className="cursor-pointer"
                    >
                      Accept
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => declineRequestMutation.mutate(req.id)}
                      isLoading={declineRequestMutation.isPending}
                      className="cursor-pointer text-[#FF5A66] hover:text-white"
                    >
                      Decline
                    </Button>
                  </div>
                </div>

                {req.requesterProfile.skills?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {req.requesterProfile.skills.map((s) => (
                      <span key={s} className="px-1.5 py-0.5 rounded bg-white/5 text-[10px] font-mono text-white/80">
                        {s}
                      </span>
                    ))}
                  </div>
                )}

                {req.note && (
                  <p className="text-xs text-[#ECECF1] italic bg-black/20 p-2 rounded-lg">
                    "{req.note}"
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </SheetModal>

      {/* 5. Host Manage Squad Members Modal */}
      <SheetModal
        isOpen={Boolean(activeManagePost)}
        onClose={() => setActiveManagePost(null)}
        title={activeManagePost ? `Squad Members (${activeManagePost.spotsTaken}/${activeManagePost.spotsTotal})` : 'Squad Members'}
        description="View team members in your private squad and manage workspace access."
      >
        <div className="space-y-3">
          {isLoadingMembers ? (
            <p className="text-xs text-[#8E8E9A] text-center py-6">Loading squad...</p>
          ) : (membersData?.members || []).length === 0 ? (
            <p className="text-xs text-[#8E8E9A] text-center py-6">No squad members yet.</p>
          ) : (
            (membersData?.members || []).map((m) => (
              <div
                key={m.profileId}
                className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3 text-left text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <Avatar name={m.displayName} size="sm" />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-white block">{m.displayName}</span>
                      {m.isCreator ? (
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[#FF3B47]/20 border border-[#FF3B47]/40 text-[#FF5A66] font-bold">
                          HOST
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[#30D158]/20 border border-[#30D158]/40 text-[#30D158]">
                          MEMBER
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#8E8E9A]">
                      Sem {m.semester} &bull; {m.branch}
                    </span>
                  </div>
                </div>

                {!m.isCreator && activeManagePost?.isCreator && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      activeManagePost &&
                      kickMemberMutation.mutate({ postId: activeManagePost.id, profileId: m.profileId })
                    }
                    isLoading={kickMemberMutation.isPending}
                    leftIcon={<UserMinus className="w-3.5 h-3.5 text-[#FF5A66]" />}
                    className="text-[#FF5A66] hover:bg-[#FF3B47]/10 cursor-pointer text-xs"
                  >
                    Remove
                  </Button>
                )}
              </div>
            ))
          )}

          {activeManagePost?.isCreator && (
            <div className="pt-4 border-t border-white/10 flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  const target = activeManagePost;
                  setActiveManagePost(null);
                  setDeleteConfirmPost(target);
                }}
                leftIcon={<Trash2 className="w-3.5 h-3.5 text-[#FF5A66]" />}
                className="text-[#FF5A66] hover:bg-[#FF3B47]/10 cursor-pointer text-xs"
              >
                Delete Project Listing
              </Button>
            </div>
          )}
        </div>
      </SheetModal>

      {/* 6. Delete Project Listing Confirmation Modal */}
      <SheetModal
        isOpen={Boolean(deleteConfirmPost)}
        onClose={() => setDeleteConfirmPost(null)}
        title="Delete Project Listing?"
        description="Are you sure you want to permanently delete this project listing and its workspace?"
      >
        <div className="space-y-4 text-left font-sans">
          <div className="p-4 rounded-xl bg-[#FF3B47]/10 border border-[#FF3B47]/20 text-xs text-white/90 space-y-1">
            <span className="font-bold block text-white">
              "{deleteConfirmPost?.title}"
            </span>
            <p className="text-[#8E8E9A]">
              This will remove the project from public exploration, disband the squad, and delete the private workspace chat.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setDeleteConfirmPost(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => deleteConfirmPost && deletePostMutation.mutate(deleteConfirmPost.id)}
              isLoading={deletePostMutation.isPending}
              className="bg-[#E5202F] hover:bg-[#FF3B47] text-white"
            >
              Confirm Delete
            </Button>
          </div>
        </div>
      </SheetModal>

      {/* 7. Custom Right-Click Context Menu */}
      <ContextMenu
        isOpen={contextMenuState.isOpen}
        position={contextMenuState.position}
        onClose={() => setContextMenuState((prev) => ({ ...prev, isOpen: false }))}
        items={contextMenuItems}
      />
    </PageTransition>
  );
}
