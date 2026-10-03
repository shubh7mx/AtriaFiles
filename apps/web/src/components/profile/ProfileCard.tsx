import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { type PublicProfileDTO } from '@atrifiles/shared';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../layout/primitives/Card';
import { MessageSquare, Shield, ShieldCheck, UserX, Calendar, Hash } from 'lucide-react';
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

  const { data, isLoading, error } = useQuery<{ ok: boolean; profile?: PublicProfileDTO; error?: string }>({
    queryKey: ['user-profile', handle],
    queryFn: async () => {
      const res = await fetch(`/api/users/${encodeURIComponent(handle)}`);
      return res.json();
    },
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <div className="p-6 flex flex-col items-center gap-4 animate-pulse">
        <div className="w-20 h-20 rounded-full bg-white/10" />
        <div className="h-5 w-32 bg-white/10 rounded" />
        <div className="h-4 w-48 bg-white/10 rounded" />
      </div>
    );
  }

  if (error || !data?.ok || !data.profile) {
    return (
      <Card elevation={2} className="p-6 text-center">
        <UserX className="w-10 h-10 text-[#8E8E9A] mx-auto mb-3" />
        <h4 className="type-title text-white mb-1">Profile Unavailable</h4>
        <p className="type-caption text-[#8E8E9A]">
          {data?.error || "This profile isn't available."}
        </p>
      </Card>
    );
  }

  const { profile } = data;

  const handleMessage = () => {
    if (onClose) onClose();
    navigate(`/dm?target=${encodeURIComponent(profile.handle)}`);
  };

  const handleFullProfile = () => {
    if (onClose) onClose();
    navigate(`/u/${encodeURIComponent(profile.handle)}`);
  };

  return (
    <div className="flex flex-col gap-5 w-full">
      {/* Header Info */}
      <div className="flex items-start gap-4">
        <Avatar
          name={profile.handle}
          config={profile.avatarConfig}
          size={64}
          className="ring-2 ring-white/10 shadow-lg"
        />

        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="type-title font-mono font-bold text-white truncate">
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

          <span className="type-caption font-mono text-[#E5202F]">
            {profile.tierTitle}
          </span>

          <div className="flex items-center gap-3 text-xs text-[#8E8E9A] font-mono mt-0.5">
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              Joined {profile.joinedMonthYear}
            </span>
            <span>•</span>
            <span className="text-[#30D158] font-bold">
              {profile.karma} Karma
            </span>
          </div>
        </div>
      </div>

      {/* Badges & Active Rooms */}
      {profile.activeRooms && profile.activeRooms.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="type-caption font-mono text-[#8E8E9A] uppercase tracking-wider">
            Active Rooms
          </span>
          <div className="flex flex-wrap gap-1.5">
            {profile.activeRooms.map((room) => (
              <span
                key={room}
                className="px-2 py-0.5 rounded bg-white/[0.04] border border-white/10 text-xs font-mono text-white/80 flex items-center gap-1"
              >
                <Hash className="w-2.5 h-2.5 text-[#E5202F]" />
                {room.replace('#', '')}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex items-center gap-2 pt-2 border-t border-white/10">
        {profile.messageStatus !== 'self' && (
          <Button
            variant="primary"
            size="sm"
            leftIcon={<MessageSquare className="w-3.5 h-3.5" />}
            onClick={handleMessage}
            disabled={profile.messageStatus === 'blocked' || profile.messageStatus === 'restricted'}
            className="flex-1"
          >
            Message
          </Button>
        )}
        <Button
          variant={profile.messageStatus === 'self' ? 'primary' : 'outline'}
          size="sm"
          onClick={handleFullProfile}
          className="flex-1"
        >
          {isSheet ? 'Open Full Profile' : 'View Profile'}
        </Button>
      </div>
    </div>
  );
};
