import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { type PublicProfileDTO } from '@atrifiles/shared';
import { Page, Card, Button, Avatar, Badge, Loader } from '../components/ui';
import { MessageSquare, Shield, ShieldCheck, UserX, Calendar, Hash, ArrowLeft } from 'lucide-react';
import { useAuth } from '../lib/auth';

export const UserProfilePage: React.FC = () => {
  const { handle } = useParams<{ handle: string }>();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();

  const cleanHandle = (handle || '').replace(/^@/, '');

  // Redirect own handle to /me
  React.useEffect(() => {
    if (currentUser?.handle && cleanHandle.toLowerCase() === currentUser.handle.toLowerCase()) {
      navigate('/me', { replace: true });
    }
  }, [cleanHandle, currentUser?.handle, navigate]);

  const { data, isLoading, error } = useQuery<{ ok: boolean; profile?: PublicProfileDTO; error?: string }>({
    queryKey: ['user-profile', cleanHandle],
    queryFn: async () => {
      const res = await fetch(`/api/users/${encodeURIComponent(cleanHandle)}`);
      return res.json();
    },
    enabled: Boolean(cleanHandle),
  });

  if (isLoading) {
    return (
      <Page maxWidth="720" className="py-12">
        <Loader variant="page" label="Decrypting profile records..." />
      </Page>
    );
  }

  if (error || !data?.ok || !data.profile) {
    return (
      <Page maxWidth="720" className="py-12">
        <Card elevation={2} className="p-8 text-center flex flex-col items-center gap-4">
          <UserX className="w-12 h-12 text-[#8E8E9A]" />
          <h2 className="type-title text-white">Profile Unavailable</h2>
          <p className="type-body text-[#8E8E9A] max-w-sm">
            {data?.error || "This profile isn't available. The operative may be inactive, banned, or restricted."}
          </p>
          <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />} onClick={() => navigate(-1)}>
            Go Back
          </Button>
        </Card>
      </Page>
    );
  }

  const { profile } = data;

  return (
    <Page maxWidth="720" className="py-8 flex flex-col gap-6">
      {/* Top Navigation */}
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-2 text-xs font-mono text-[#8E8E9A] hover:text-white transition-colors cursor-pointer w-fit"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>BACK</span>
      </button>

      {/* Main Profile Card */}
      <Card elevation={2} className="p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
          <Avatar
            name={profile.handle}
            seed={profile.avatarConfig?.seed || profile.handle}
            variant={profile.avatarConfig?.variant}
            paletteIndex={profile.avatarConfig?.paletteIndex}
            size={96}
            className="ring-4 ring-white/10 shadow-2xl"
          />

          <div className="flex flex-col gap-1.5 flex-1 min-w-0">
            <div className="flex items-center justify-center sm:justify-start gap-2.5 flex-wrap">
              <h1 className="type-h1 font-mono font-bold text-white">
                @{profile.handle}
              </h1>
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

            <span className="type-caption font-mono text-[#E5202F] font-semibold tracking-wider uppercase">
              {profile.tierTitle}
            </span>

            <div className="flex items-center justify-center sm:justify-start gap-4 text-xs font-mono text-[#8E8E9A] pt-1">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Joined {profile.joinedMonthYear}
              </span>
              <span>•</span>
              <span className="text-[#30D158] font-bold">
                {profile.karma} Karma
              </span>
            </div>
          </div>
        </div>

        {/* Badges / Active Rooms Section */}
        {profile.activeRooms && profile.activeRooms.length > 0 && (
          <div className="pt-4 border-t border-white/10 flex flex-col gap-2">
            <span className="type-caption font-mono text-[#8E8E9A] uppercase tracking-wider">
              Active In Channels
            </span>
            <div className="flex flex-wrap gap-2">
              {profile.activeRooms.map((room) => (
                <span
                  key={room}
                  className="px-3 py-1 rounded-lg bg-white/[0.04] border border-white/10 text-xs font-mono text-white/90 flex items-center gap-1.5"
                >
                  <Hash className="w-3 h-3 text-[#E5202F]" />
                  {room.replace('#', '')}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Action Row */}
        <div className="pt-4 border-t border-white/10 flex items-center gap-3">
          <Button
            variant="primary"
            leftIcon={<MessageSquare className="w-4 h-4" />}
            onClick={() => navigate(`/dm?target=${encodeURIComponent(profile.handle)}`)}
            disabled={profile.messageStatus === 'blocked' || profile.messageStatus === 'restricted'}
            className="flex-1"
          >
            Send Direct Message
          </Button>
        </div>
      </Card>
    </Page>
  );
};
