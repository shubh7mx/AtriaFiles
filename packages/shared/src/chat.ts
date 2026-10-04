import { z } from 'zod';

export const ALLOWED_EMOJIS = ['heart', 'fire', 'laugh', 'eyes', 'clap', 'skull'] as const;
export type AllowedEmoji = typeof ALLOWED_EMOJIS[number];

export const allowedEmojiSchema = z.enum(ALLOWED_EMOJIS);

export const roomTypeSchema = z.enum([
  'chat',
  'cards_confession',
  'cards_collab',
  'feedback',
  'dm',
  'collab_thread',
]);
export type RoomType = z.infer<typeof roomTypeSchema>;

export const roomSummaryDtoSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  type: roomTypeSchema,
  iconName: z.string().optional(),
  category: z.enum(['social', 'campus', 'requested', 'private']),
  isLocked: z.boolean(),
  isArchived: z.boolean(),
  unreadCount: z.number(),
  onlineCount: z.number(),
});
export type RoomSummaryDto = z.infer<typeof roomSummaryDtoSchema>;

export const groupedRoomsResponseSchema = z.object({
  social: z.array(roomSummaryDtoSchema),
  campus: z.array(roomSummaryDtoSchema),
  requested: z.array(roomSummaryDtoSchema),
  private: z.array(roomSummaryDtoSchema),
});
export type GroupedRoomsResponse = z.infer<typeof groupedRoomsResponseSchema>;

export const reactionSummarySchema = z.record(
  allowedEmojiSchema,
  z.object({
    count: z.number(),
    reacted: z.boolean(),
  }),
);
export type ReactionSummary = z.infer<typeof reactionSummarySchema>;

export const replyToPreviewSchema = z
  .object({
    id: z.string(),
    authorHandle: z.string(),
    body: z.string(),
  })
  .nullable();

export const chatMessageDtoSchema = z.object({
  id: z.string(),
  roomId: z.string().uuid(),
  roomSlug: z.string(),
  authorHandle: z.string(),
  authorAvatarSeed: z.number(),
  body: z.string().max(1000),
  replyTo: replyToPreviewSchema.optional(),
  reactions: reactionSummarySchema,
  status: z.enum(['visible', 'hidden', 'deleted']),
  mine: z.boolean(),
  createdAt: z.string(),
  tempId: z.string().optional(),
  clientMsgId: z.string().optional(),
});
export type ChatMessageDto = z.infer<typeof chatMessageDtoSchema>;

export const postMessageInputSchema = z.object({
  body: z.string().trim().min(1, 'Message cannot be empty').max(1000, 'Max 1000 characters'),
  replyToId: z.string().optional().nullable(),
  tempId: z.string().optional(),
  clientMsgId: z.string().optional(),
});
export type PostMessageInput = z.infer<typeof postMessageInputSchema>;

export const toggleReactionInputSchema = z.object({
  emoji: allowedEmojiSchema,
});
export type ToggleReactionInput = z.infer<typeof toggleReactionInputSchema>;

// ---------------------------------------------------------------------------
// WebSocket Protocol Schemas
// ---------------------------------------------------------------------------

export const wsClientEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('join'),
    room: z.string(),
  }),
  z.object({
    type: z.literal('leave'),
    room: z.string(),
  }),
  z.object({
    type: z.literal('send'),
    room: z.string(),
    body: z.string().trim().min(1).max(1000),
    replyToId: z.string().optional().nullable(),
    tempId: z.string().optional(),
    clientMsgId: z.string().optional(),
  }),
  z.object({
    type: z.literal('react'),
    messageId: z.string(),
    emoji: allowedEmojiSchema,
  }),
  z.object({
    type: z.literal('typing'),
    room: z.string(),
  }),
  z.object({
    type: z.literal('typing_stop'),
    room: z.string(),
  }),
  z.object({
    type: z.literal('ping'),
  }),
]);
export type WsClientEvent = z.infer<typeof wsClientEventSchema>;

export const wsServerEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('message'),
    message: chatMessageDtoSchema,
  }),
  z.object({
    type: z.literal('reaction'),
    messageId: z.string(),
    reactions: reactionSummarySchema,
    userId: z.string().optional(),
    userHandle: z.string().optional(),
  }),
  z.object({
    type: z.literal('typing'),
    room: z.string(),
    handle: z.string(),
  }),
  z.object({
    type: z.literal('typing_stop'),
    room: z.string(),
    handle: z.string(),
  }),
  z.object({
    type: z.literal('typing_state'),
    room: z.string(),
    handles: z.array(z.string()).default([]),
    count: z.number(),
  }),
  z.object({
    type: z.literal('presence'),
    room: z.string(),
    count: z.number(),
  }),
  z.object({
    type: z.literal('voice_presence'),
    channelSlug: z.string(),
    count: z.number(),
    samples: z.array(
      z.object({
        handle: z.string(),
        avatarConfig: z.any().optional(),
      }),
    ).default([]),
  }),
  z.object({
    type: z.literal('ack'),
    tempId: z.string().optional(),
    clientMsgId: z.string().optional(),
    messageId: z.string(),
    status: z.enum(['ok', 'moderated', 'rate_limited', 'error']),
    error: z.string().optional(),
  }),
  z.object({
    type: z.literal('error'),
    code: z.string(),
    message: z.string(),
  }),
  z.object({
    type: z.literal('pong'),
  }),
]);
export type WsServerEvent = z.infer<typeof wsServerEventSchema>;
