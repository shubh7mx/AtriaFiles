import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Check,
  Trash2,
  MessageSquare,
  Flame,
  Users,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { SheetModal, Button, Badge } from '../ui';
import { type NotificationDto } from '@atrifiles/shared';

export interface NotificationDropdownProps {
  isOpen: boolean;
  onClose: () => void;
}

function getNotificationIcon(type: string) {
  switch (type) {
    case 'mention':
      return <MessageSquare className="w-4 h-4 text-[#FF5A66]" />;
    case 'reply':
      return <MessageSquare className="w-4 h-4 text-[#5E9EFF]" />;
    case 'confession_approved':
      return <Flame className="w-4 h-4 text-[#FFD60A]" />;
    case 'collab_join':
    case 'collab_status':
      return <Users className="w-4 h-4 text-[#30D158]" />;
    case 'feedback_status':
      return <AlertCircle className="w-4 h-4 text-[#E5202F]" />;
    default:
      return <Sparkles className="w-4 h-4 text-[#8E8E9A]" />;
  }
}

export const NotificationDropdown: React.FC<NotificationDropdownProps> = ({
  isOpen,
  onClose,
}) => {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<{
    ok: boolean;
    notifications: NotificationDto[];
    unreadCount: number;
  }>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await fetch('/api/notifications', { credentials: 'include' });
      return res.json();
    },
    enabled: isOpen,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id?: string) => {
      await fetch('/api/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await fetch(`/api/notifications/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const notificationsList = data?.notifications || [];

  return (
    <SheetModal isOpen={isOpen} onClose={onClose} title="Notifications">
      <div className="flex flex-col gap-4 text-left font-sans">
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-white uppercase tracking-[0.06em]">
              Alerts &amp; Updates
            </span>
            {data && data.unreadCount > 0 && (
              <Badge variant="accent" size="sm">
                {data.unreadCount} unread
              </Badge>
            )}
          </div>
          {data && data.unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => markReadMutation.mutate()}
              className="text-xs h-7"
            >
              <Check className="w-3.5 h-3.5 mr-1" />
              Mark all read
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-xs text-[#8E8E9A]">Loading alerts...</div>
        ) : notificationsList.length === 0 ? (
          <div className="py-12 text-center flex flex-col items-center gap-2">
            <Bell className="w-8 h-8 text-[#8E8E9A]/40" />
            <p className="text-xs text-[#8E8E9A]">You're all caught up. No new notifications.</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {notificationsList.map((n) => {
              const isUnread = !n.readAt;
              return (
                <div
                  key={n.id}
                  className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                    isUnread
                      ? 'bg-white/[0.04] border-[#E5202F]/30 text-white'
                      : 'bg-black/30 border-white/5 text-[#8E8E9A]'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 p-1 rounded-lg bg-white/5 shrink-0">
                      {getNotificationIcon(n.type)}
                    </div>
                    <div className="min-w-0 truncate">
                      <div className="text-xs font-semibold text-[#ECECF1] truncate">
                        {n.type === 'mention'
                          ? `@${n.payload.authorHandle || 'Someone'} mentioned you`
                          : n.type === 'feedback_status'
                          ? `Feedback: ${n.payload.title || 'Status update'}`
                          : n.type === 'confession_approved'
                          ? 'Your confession is approved'
                          : n.type === 'reply'
                          ? 'New reply to your message'
                          : 'Campus update'}
                      </div>
                      {n.payload.snippet && (
                        <p className="text-[11px] text-[#8E8E9A] truncate mt-0.5 font-sans">
                          &ldquo;{n.payload.snippet}&rdquo;
                        </p>
                      )}
                      <span className="text-[10px] text-[#63636E]" data-meta="true">
                        {new Date(n.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isUnread && (
                      <button
                        type="button"
                        aria-label="Mark read"
                        onClick={() => markReadMutation.mutate(n.id)}
                        className="p-1 text-[#8E8E9A] hover:text-white transition-colors cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Delete notification"
                      onClick={() => deleteMutation.mutate(n.id)}
                      className="p-1 text-[#8E8E9A] hover:text-[#FF5A66] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </SheetModal>
  );
};
