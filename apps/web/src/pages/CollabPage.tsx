import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Inbox,
  Check,
  Briefcase,
  Edit2,
} from 'lucide-react';
import {
  Button,
  GlowCard,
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
  Tabs,
  Avatar,
} from '../components/ui';
import { FormField, ChipInput, Notice } from '../components/ui/FormControls';
import {
  COLLAB_CATEGORIES,
  COLLAB_MEETING_MODES,
  type CollabProfileDto,
  type CollabPostDto,
  type CollabRequestDto,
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

  // Profile Form State
  const [profileName, setProfileName] = useState('');
  const [profileSemester, setProfileSemester] = useState(1);
  const [profileBranch, setProfileBranch] = useState<string>(CAMPUS_BRANCHES[0]);
  const [profileSkills, setProfileSkills] = useState<string[]>([]);
  const [profileSafetyAck, setProfileSafetyAck] = useState(false);

  // Post Form State
  const [postTitle, setPostTitle] = useState('');
  const [postDescription, setPostDescription] = useState('');
  const [postCategory, setPostCategory] = useState<string>(COLLAB_CATEGORIES[0]);
  const [postMeetingMode, setPostMeetingMode] = useState<string>(COLLAB_MEETING_MODES[0]);
  const [postSemester, setPostSemester] = useState(1);
  const [postBranch, setPostBranch] = useState<string>(CAMPUS_BRANCHES[0]);
  const [postTags, setPostTags] = useState<string[]>([]);
  const [postSpots, setPostSpots] = useState(3);
  const [postDeadlineDays] = useState(30);

  // Filter state
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // 1. Fetch Separate Collab Profile
  const { data: profileData } = useQuery<{ ok: boolean; profile: CollabProfileDto | null }>({
    queryKey: ['collab', 'profile'],
    queryFn: async () => {
      const res = await fetch('/api/collab/profile', { credentials: 'include' });
      return res.json();
    },
    staleTime: 60_000,
  });

  const myProfile = profileData?.profile;

  // Sync profile form fields with existing profile
  useEffect(() => {
    if (myProfile) {
      setProfileName(myProfile.displayName);
      setProfileSemester(myProfile.semester);
      setProfileBranch(myProfile.branch);
      setProfileSkills(myProfile.skills || []);
      setProfileSafetyAck(true);
    }
  }, [myProfile]);

  // 2. Fetch Public Collab Projects
  const { data: postsData, isLoading: isPostsLoading } = useQuery<{ ok: boolean; posts: CollabPostDto[] }>({
    queryKey: ['collab', 'posts'],
    queryFn: async () => {
      const res = await fetch('/api/collab/posts', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 5_000,
  });

  // 3. Fetch Host Requests
  const { data: requestsData } = useQuery<{ ok: boolean; requests: CollabRequestDto[] }>({
    queryKey: ['collab', 'requests', activeRequestsPostId],
    queryFn: async () => {
      if (!activeRequestsPostId) return { ok: true, requests: [] };
      const res = await fetch(`/api/collab/posts/${activeRequestsPostId}/requests`, { credentials: 'include' });
      return res.json();
    },
    enabled: Boolean(activeRequestsPostId),
  });

  // Mutations
  const createProfileMutation = useMutation({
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
      toast.success('Collab Identity Saved', 'Your separate project profile has been updated.');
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
          description: postDescription.trim(),
          category: postCategory,
          meetingMode: postMeetingMode,
          semester: postSemester,
          branch: postBranch,
          tags: postTags,
          spotsTotal: postSpots,
          deadlineDays: postDeadlineDays,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish post');
      return data;
    },
    onSuccess: (data) => {
      toast.success('Project Published', 'Your squad project is live.');
      setIsCreateModalOpen(false);
      setPostTitle('');
      setPostDescription('');
      setPostTags([]);
      queryClient.invalidateQueries({ queryKey: ['collab', 'posts'] });
      if (data.threadRoomSlug) {
        navigate(`/rooms/${data.threadRoomSlug}`);
      }
    },
    onError: (err: any) => {
      toast.danger('Post Error', err.message);
    },
  });

  const sendRequestMutation = useMutation({
    mutationFn: async () => {
      if (!requestTargetPost) return;
      const res = await fetch(`/api/collab/posts/${requestTargetPost.id}/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ note: requestNote.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit request');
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
      toast.success('Member Accepted', 'Squad member added to private group thread.');
      queryClient.invalidateQueries({ queryKey: ['collab', 'requests'] });
      queryClient.invalidateQueries({ queryKey: ['collab', 'posts'] });
    },
    onError: (err: any) => {
      toast.danger('Accept Failed', err.message);
    },
  });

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
  const myCreatedPosts = allPosts.filter((p) => p.isCreator);
  const filteredPosts = (activeTab === 'explore' ? allPosts : myCreatedPosts).filter((p) => {
    if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
    return true;
  });

  return (
    <PageTransition>
      <Page maxWidth="960" className="relative z-10 text-left font-sans">
        <Stack gap={28}>
          <PageHeader
            eyebrow="TEAM FORMATION & SQUADS"
            title="Project Collab"
            description="Find teammates for hackathons, study groups, and side projects with separate privacy-safe identities."
            actions={
              <div className="flex items-center gap-2">
                {myProfile && (
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                    onClick={() => setIsProfileModalOpen(true)}
                    className="text-xs"
                  >
                    Edit Collab Identity
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  data-testid="collab-create-trigger"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={handleStartPost}
                  className="shadow-[0_0_16px_rgba(229,32,47,0.35)]"
                >
                  Post a Project
                </Button>
              </div>
            }
          />

          {/* Active Identity Summary Pill */}
          {myProfile && (
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3 select-none">
              <div className="flex items-center gap-2.5">
                <Avatar name={myProfile.displayName} size="xs" />
                <div className="text-xs">
                  <span className="text-white font-bold">Appearing as: {myProfile.displayName}</span>
                  <span className="text-[#8E8E9A] block text-[11px]">
                    Sem {myProfile.semester} &bull; {myProfile.branch} {myProfile.skills?.length > 0 ? `(${myProfile.skills.join(', ')})` : ''}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(true)}
                className="text-xs font-semibold text-[#FF5A66] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>
          )}

          {/* Segmented Tabs: Explore vs My Projects */}
          <Tabs
            items={[
              { id: 'explore', label: 'Explore Projects', badge: allPosts.length },
              { id: 'my-projects', label: 'My Projects', badge: myCreatedPosts.length > 0 ? myCreatedPosts.length : undefined },
            ]}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as any)}
          />

          {/* Category Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-thin-scrollbar">
            {['All', ...COLLAB_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-white/10 border-white/20 text-white font-semibold'
                    : 'bg-white/[0.02] border-white/5 text-[#8E8E9A] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Project Cards Grid */}
          <Section>
            {isPostsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <GlowCard key={i} intensity="low" className="p-5 h-48 animate-pulse bg-white/[0.02]">
                    <div className="w-full h-full" />
                  </GlowCard>
                ))}
              </div>
            ) : filteredPosts.length === 0 ? (
              <GlowCard intensity="low" className="p-12 text-center space-y-3">
                <Briefcase className="w-10 h-10 text-[#8E8E9A]/40 mx-auto" />
                <h3 className="text-sm font-bold text-white font-sans">No projects match</h3>
                <p className="text-xs text-[#8E8E9A] max-w-sm mx-auto">
                  Be the first student to post a hackathon squad, research paper, or study group.
                </p>
                <Button variant="primary" size="sm" onClick={handleStartPost} className="mt-2">
                  Post a Project
                </Button>
              </GlowCard>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredPosts.map((post) => (
                  <GlowCard
                    key={post.id}
                    intensity="low"
                    className="p-5 flex flex-col justify-between gap-4 text-left border border-white/10 hover:border-white/20 transition-all"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <Badge variant="accent" size="sm">
                          {post.category}
                        </Badge>
                        <span className="text-xs font-mono font-semibold text-[#30D158]" data-meta="true">
                          {post.spotsLeft} {post.spotsLeft === 1 ? 'spot left' : 'spots left'}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-white font-sans">{post.title}</h3>
                        <p className="text-xs text-[#8E8E9A] line-clamp-3 leading-relaxed mt-1 font-sans">
                          {post.description}
                        </p>
                      </div>

                      {/* Tag badges */}
                      {post.tags && post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {post.tags.map((t) => (
                            <span
                              key={t}
                              className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/5 text-[10px] font-mono text-[#ECECF1]"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Footer Row: Posted By Label + Action */}
                    <div className="pt-3 border-t border-white/5 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#8E8E9A] font-sans truncate">
                        {post.postedByLabel} &bull; {post.meetingMode}
                      </span>

                      {post.isCreator ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            variant="secondary"
                            size="sm"
                            leftIcon={<Inbox className="w-3.5 h-3.5" />}
                            onClick={() => setActiveRequestsPostId(post.id)}
                            className="text-xs"
                          >
                            Requests
                          </Button>
                        </div>
                      ) : post.hasRequested ? (
                        <Button variant="ghost" size="sm" disabled className="text-xs text-[#8E8E9A] shrink-0">
                          Pending
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleStartRequest(post)}
                          className="text-xs shrink-0 shadow-[0_0_12px_rgba(229,32,47,0.3)]"
                        >
                          Request to Join
                        </Button>
                      )}
                    </div>
                  </GlowCard>
                ))}
              </div>
            )}
          </Section>
        </Stack>
      </Page>

      {/* 1. Collab Profile Setup Sheet Modal */}
      <SheetModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        title="Collab Identity Profile"
        description="Separate project identity. Teammates only see this name."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createProfileMutation.mutate();
          }}
          className="space-y-4 text-left font-sans"
        >
          <Notice variant="neutral" title="Privacy-Safe Project Identity">
            Your collab profile is completely decoupled from your AtriaFiles account. Teammates never see your AtriaFiles handle.
          </Notice>

          <FormField
            label="Display Name"
            required
            helperText="2 to 24 characters. Letters, numbers, and spaces only."
          >
            <Input
              placeholder="e.g. Alex, Rahul, or Nickname"
              value={profileName}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setProfileName(e.target.value)}
              required
              maxLength={24}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Semester" required>
              <select
                value={profileSemester}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setProfileSemester(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s} className="bg-[#121218]">
                    Semester {s}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Branch" required>
              <select
                value={profileBranch}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setProfileBranch(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans"
              >
                {CAMPUS_BRANCHES.map((b) => (
                  <option key={b} value={b} className="bg-[#121218]">
                    {b}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Skills" optional helperText="Add up to 6 skills (press Enter or comma)">
            <ChipInput
              tags={profileSkills}
              onChange={setProfileSkills}
              placeholder="e.g. React, Python, UI Design"
              maxTags={6}
            />
          </FormField>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white/[0.02] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={profileSafetyAck}
              onChange={(e) => setProfileSafetyAck(e.target.checked)}
              className="mt-0.5"
            />
            <span className="text-xs text-[#ECECF1] leading-relaxed">
              I understand that meeting in person should always be in public campus areas.
            </span>
          </label>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={!profileSafetyAck || !profileName.trim() || createProfileMutation.isPending}
            isLoading={createProfileMutation.isPending}
            className="w-full shadow-[0_0_16px_rgba(229,32,47,0.35)]"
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
        description="Recruit teammates for hackathons, side projects, and study squads."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createPostMutation.mutate();
          }}
          className="space-y-4 text-left font-sans"
        >
          <FormField label="Project Title" required>
            <Input
              placeholder="e.g. Smart Campus Navigation App"
              value={postTitle}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPostTitle(e.target.value)}
              required
              maxLength={80}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Category" required>
              <select
                value={postCategory}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setPostCategory(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans"
              >
                {COLLAB_CATEGORIES.map((c) => (
                  <option key={c} value={c} className="bg-[#121218]">
                    {c}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Meeting Mode" required>
              <select
                value={postMeetingMode}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setPostMeetingMode(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans"
              >
                {COLLAB_MEETING_MODES.map((m) => (
                  <option key={m} value={m} className="bg-[#121218]">
                    {m}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Description & Deliverables" required>
            <Textarea
              rows={4}
              placeholder="Explain project goals, deliverables, and what teammates will build together."
              value={postDescription}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setPostDescription(e.target.value)}
              required
              maxLength={1000}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Squad Size (Spots)" required>
              <Input
                type="number"
                min={1}
                max={10}
                value={postSpots}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPostSpots(Number(e.target.value))}
                required
              />
            </FormField>

            <FormField label="Required Skills" optional>
              <ChipInput
                tags={postTags}
                onChange={setPostTags}
                placeholder="e.g. Flutter, ROS"
                maxTags={5}
              />
            </FormField>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={!postTitle.trim() || !postDescription.trim() || createPostMutation.isPending}
            isLoading={createPostMutation.isPending}
            className="w-full shadow-[0_0_16px_rgba(229,32,47,0.35)]"
          >
            Publish Project &amp; Open Squad
          </Button>
        </form>
      </SheetModal>

      {/* 3. Request to Join Sheet Modal */}
      <SheetModal
        isOpen={Boolean(requestTargetPost)}
        onClose={() => setRequestTargetPost(null)}
        title="Request to Join Squad"
      >
        <div className="space-y-4 text-left font-sans">
          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2 text-xs">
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

          <FormField label="Note to Host" optional helperText="Share relevant experience or what part you want to build (max 200 chars).">
            <Textarea
              rows={3}
              placeholder="e.g. I have experience with ROS and would love to handle drone telemetry."
              value={requestNote}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setRequestNote(e.target.value)}
              maxLength={200}
            />
          </FormField>

          <Button
            variant="primary"
            size="lg"
            onClick={() => sendRequestMutation.mutate()}
            isLoading={sendRequestMutation.isPending}
            className="w-full shadow-[0_0_16px_rgba(229,32,47,0.35)]"
          >
            Send Join Request
          </Button>
        </div>
      </SheetModal>

      {/* 4. Host Requests Management Sheet Modal */}
      <SheetModal
        isOpen={Boolean(activeRequestsPostId)}
        onClose={() => setActiveRequestsPostId(null)}
        title="Incoming Squad Requests"
      >
        <div className="space-y-3 text-left font-sans">
          {requestsData?.requests && requestsData.requests.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#8E8E9A]">
              No pending join requests for this project.
            </div>
          ) : (
            requestsData?.requests?.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={req.requesterProfile.displayName} size="sm" />
                    <div>
                      <span className="text-xs font-bold text-white block">
                        {req.requesterProfile.displayName}
                      </span>
                      <span className="text-[11px] text-[#8E8E9A] block">
                        Sem {req.requesterProfile.semester} &bull; {req.requesterProfile.branch}
                      </span>
                    </div>
                  </div>

                  <span className="text-[10px] font-mono text-[#8E8E9A]">
                    {new Date(req.createdAt).toLocaleDateString()}
                  </span>
                </div>

                {req.note && (
                  <p className="text-xs text-[#ECECF1] bg-black/40 p-2.5 rounded-xl border border-white/5 italic">
                    "{req.note}"
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-1 border-t border-white/5">
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Check className="w-3.5 h-3.5" />}
                    onClick={() => acceptRequestMutation.mutate(req.id)}
                    className="text-xs"
                  >
                    Accept
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </SheetModal>
    </PageTransition>
  );
}
