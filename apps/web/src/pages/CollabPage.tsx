import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Inbox,
  ShieldCheck,
  Check,
  Briefcase,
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
import {
  COLLAB_CATEGORIES,
  COLLAB_MEETING_MODES,
  type CollabProfileDto,
  type CollabPostDto,
  type CollabRequestDto,
} from '@atrifiles/shared';

export function CollabPage() {
  const toast = useToast();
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
  const [profileBranch, setProfileBranch] = useState('Computer Science');
  const [profileSkillsText, setProfileSkillsText] = useState('');
  const [profileSafetyAck, setProfileSafetyAck] = useState(false);

  // Post Form State
  const [postTitle, setPostTitle] = useState('');
  const [postDescription, setPostDescription] = useState('');
  const [postCategory, setPostCategory] = useState<string>(COLLAB_CATEGORIES[0]);
  const [postMeetingMode, setPostMeetingMode] = useState<string>(COLLAB_MEETING_MODES[0]);
  const [postSemester, setPostSemester] = useState(1);
  const [postBranch, setPostBranch] = useState('Computer Science');
  const [postTagsText, setPostTagsText] = useState('');
  const [postSpots, setPostSpots] = useState(3);
  const [postDeadlineDays] = useState(30);

  // 1. Fetch Separate Collab Profile
  const { data: profileData } = useQuery<{ ok: boolean; profile: CollabProfileDto | null }>({
    queryKey: ['collab', 'profile'],
    queryFn: async () => {
      const res = await fetch('/api/collab/profile', { credentials: 'include' });
      return res.json();
    },
  });

  const myProfile = profileData?.profile;

  // 2. Fetch Public Collab Projects
  const { data: postsData, isLoading: isPostsLoading } = useQuery<{ ok: boolean; posts: CollabPostDto[] }>({
    queryKey: ['collab', 'posts'],
    queryFn: async () => {
      const res = await fetch('/api/collab/posts', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 10_000,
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
      const skills = profileSkillsText.split(',').map((s) => s.trim()).filter(Boolean);
      const res = await fetch('/api/collab/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          displayName: profileName,
          semester: profileSemester,
          branch: profileBranch,
          skills,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save profile');
      return data;
    },
    onSuccess: () => {
      toast.success('Collab Profile Created', 'Your separate project identity is active.');
      setIsProfileModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['collab', 'profile'] });
    },
    onError: (err: any) => {
      toast.danger('Profile Error', err.message);
    },
  });

  const createPostMutation = useMutation({
    mutationFn: async () => {
      const tags = postTagsText.split(',').map((s) => s.trim()).filter(Boolean);
      const res = await fetch('/api/collab/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: postTitle,
          description: postDescription,
          category: postCategory,
          meetingMode: postMeetingMode,
          semester: postSemester,
          branch: postBranch,
          tags,
          spotsTotal: postSpots,
          deadlineDays: postDeadlineDays,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish post');
      return data;
    },
    onSuccess: () => {
      toast.success('Project Published', 'Your collab post is live.');
      setIsCreateModalOpen(false);
      setPostTitle('');
      setPostDescription('');
      queryClient.invalidateQueries({ queryKey: ['collab', 'posts'] });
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
        body: JSON.stringify({ note: requestNote }),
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
  const displayedPosts = activeTab === 'explore' ? allPosts : myCreatedPosts;

  return (
    <PageTransition>
      <Page maxWidth="960" className="relative z-10 text-left font-sans">
        <Stack gap={28}>
          <PageHeader
            eyebrow="TEAM FORMATION & SQUADS"
            title="Project Collab"
            description="Find teammates for hackathons, study groups, and side projects with separate privacy-safe identities."
            actions={
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={handleStartPost}
                className="shadow-[0_0_16px_rgba(229,32,47,0.35)]"
              >
                Post a Project
              </Button>
            }
          />

          {/* Segmented Tabs */}
          <Tabs
            items={[
              { id: 'explore', label: 'Explore Projects', badge: allPosts.length },
              { id: 'my-projects', label: 'My Projects', badge: myCreatedPosts.length > 0 ? myCreatedPosts.length : undefined },
            ]}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as any)}
          />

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
            ) : displayedPosts.length === 0 ? (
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
                {displayedPosts.map((post) => (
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
                        <Button
                          variant="secondary"
                          size="sm"
                          leftIcon={<Inbox className="w-3.5 h-3.5" />}
                          onClick={() => setActiveRequestsPostId(post.id)}
                          className="text-xs shrink-0"
                        >
                          Requests
                        </Button>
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
        title="Collab Identity Setup"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createProfileMutation.mutate();
          }}
          className="space-y-4 text-left font-sans"
        >
          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-[#FFD60A]">
              <ShieldCheck className="w-4 h-4" />
              <span>Separate Project Identity</span>
            </div>
            <p className="text-[#8E8E9A] leading-relaxed">
              Your collab profile is separate from your AtriaFiles username. Teammates only see this display name.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase text-[#8E8E9A] font-semibold">Display Name</label>
            <Input
              placeholder="e.g. Alex, Rahul, or Nickname"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              required
              maxLength={24}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase text-[#8E8E9A] font-semibold">Semester</label>
              <select
                value={profileSemester}
                onChange={(e) => setProfileSemester(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-white text-sm font-sans"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s} className="bg-[#121218]">
                    Semester {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase text-[#8E8E9A] font-semibold">Branch</label>
              <Input
                placeholder="e.g. CSE, ISE, ECE"
                value={profileBranch}
                onChange={(e) => setProfileBranch(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase text-[#8E8E9A] font-semibold">Skills (Comma-separated)</label>
            <Input
              placeholder="e.g. React, Python, UI Design, Figma"
              value={profileSkillsText}
              onChange={(e) => setProfileSkillsText(e.target.value)}
            />
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white/[0.02] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={profileSafetyAck}
              onChange={(e) => setProfileSafetyAck(e.target.checked)}
              className="mt-0.5"
            />
            <span className="text-xs text-[#ECECF1] leading-relaxed">
              I understand that meeting in person should always be in public campus areas and teammates only see my collab name.
            </span>
          </label>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={!profileSafetyAck || !profileName || createProfileMutation.isPending}
            isLoading={createProfileMutation.isPending}
            className="w-full shadow-[0_0_16px_rgba(229,32,47,0.35)]"
          >
            Create Collab Identity
          </Button>
        </form>
      </SheetModal>

      {/* 2. Create Project Modal */}
      <SheetModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Post a Project Listing"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createPostMutation.mutate();
          }}
          className="space-y-4 text-left font-sans"
        >
          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase text-[#8E8E9A] font-semibold">Project Title</label>
            <Input
              placeholder="e.g. Smart Campus Navigation App"
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              required
              maxLength={80}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase text-[#8E8E9A] font-semibold">Category</label>
              <select
                value={postCategory}
                onChange={(e) => setPostCategory(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-white text-sm font-sans"
              >
                {COLLAB_CATEGORIES.map((c) => (
                  <option key={c} value={c} className="bg-[#121218]">
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase text-[#8E8E9A] font-semibold">Meeting Mode</label>
              <select
                value={postMeetingMode}
                onChange={(e) => setPostMeetingMode(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-white text-sm font-sans"
              >
                {COLLAB_MEETING_MODES.map((m) => (
                  <option key={m} value={m} className="bg-[#121218]">
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase text-[#8E8E9A] font-semibold">Description &amp; Deliverables</label>
            <Textarea
              rows={4}
              placeholder="Explain project goals, what teammates will build, and what skills are helpful."
              value={postDescription}
              onChange={(e) => setPostDescription(e.target.value)}
              required
              maxLength={1000}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase text-[#8E8E9A] font-semibold">Squad Size (Spots)</label>
              <Input
                type="number"
                min={1}
                max={10}
                value={postSpots}
                onChange={(e) => setPostSpots(Number(e.target.value))}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase text-[#8E8E9A] font-semibold">Skills Needed (Tags)</label>
              <Input
                placeholder="e.g. Flutter, Node.js"
                value={postTagsText}
                onChange={(e) => setPostTagsText(e.target.value)}
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={!postTitle || !postDescription || createPostMutation.isPending}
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
          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1 text-xs">
            <span className="text-white font-bold block">
              You will appear as: {myProfile?.displayName || 'Student'}, Sem {myProfile?.semester} · {myProfile?.branch}
            </span>
            <span className="text-[#8E8E9A] block">
              Your real handle and AtriaFiles profile remain 100% hidden.
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase text-[#8E8E9A] font-semibold">
              Note to Host (Optional, max 200 chars)
            </label>
            <Textarea
              rows={3}
              placeholder="Share what part of the project you'd like to work on or relevant experience."
              value={requestNote}
              onChange={(e) => setRequestNote(e.target.value)}
              maxLength={200}
            />
          </div>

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
