import type {
  users,
  rooms,
  messages,
  confessions,
  comments,
  collabPosts,
  roomRequests,
} from '../schema/tables.js';

/**
 * Explicit Response DTOs.
 *
 * NON-NEGOTIABLE RULE 1:
 * NEVER expose author_id, email, email_hash, or IP addresses in any API response.
 * Always map raw DB rows through these functions.
 */

// ---------------------------------------------------------------------------
// 1. User Profile DTO (Public)
// ---------------------------------------------------------------------------
export interface PublicUserDto {
  handle: string;
  avatarSeed?: number | null;
  avatarConfig?: unknown;
  role: 'member' | 'mod' | 'admin';
  createdAt: string;
}

export function toPublicUser(user: typeof users.$inferSelect): PublicUserDto {
  return {
    handle: user.handle,
    avatarSeed: (user as any).avatarSeed ?? 0,
    avatarConfig: user.avatarConfig,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 2. Room DTO
// ---------------------------------------------------------------------------
export interface PublicRoomDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  type: string;
  isLocked: boolean;
  createdAt: string;
}

export function toPublicRoom(room: typeof rooms.$inferSelect): PublicRoomDto {
  return {
    id: room.id,
    slug: room.slug,
    name: room.name,
    description: room.description,
    type: room.type,
    isLocked: room.isLocked,
    createdAt: room.createdAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 3. Message DTO
// ---------------------------------------------------------------------------
export interface PublicMessageDto {
  id: string; // serialized string from bigint
  roomId: string;
  authorHandle: string;
  authorAvatarSeed: number;
  body: string;
  replyToId: string | null;
  status: string;
  createdAt: string;
}

export function toPublicMessage(
  message: typeof messages.$inferSelect,
  author: { handle: string; avatarSeed: number },
): PublicMessageDto {
  return {
    id: String(message.id),
    roomId: message.roomId,
    authorHandle: author.handle,
    authorAvatarSeed: author.avatarSeed,
    body: message.status === 'visible' ? message.body : '[Message hidden]',
    replyToId: message.replyToId !== null ? String(message.replyToId) : null,
    status: message.status,
    createdAt: message.createdAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 4. Confession DTO
// ---------------------------------------------------------------------------
export interface PublicConfessionDto {
  id: string;
  body: string;
  status: string;
  score: number;
  commentCount: number;
  reactionCount: number;
  createdAt: string;
}

export function toPublicConfession(
  confession: typeof confessions.$inferSelect,
): PublicConfessionDto {
  return {
    id: confession.id,
    body:
      confession.status === 'approved' ? confession.body : '[Pending review]',
    status: confession.status,
    score: confession.score,
    commentCount: confession.commentCount,
    reactionCount: confession.reactionCount,
    createdAt: confession.createdAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 5. Comment DTO
// ---------------------------------------------------------------------------
export interface PublicCommentDto {
  id: string;
  confessionId: string;
  parentId: string | null;
  authorHandle: string;
  body: string;
  createdAt: string;
}

export function toPublicComment(
  comment: typeof comments.$inferSelect,
  author: { handle: string },
): PublicCommentDto {
  return {
    id: comment.id,
    confessionId: comment.confessionId,
    parentId: comment.parentId,
    authorHandle: author.handle,
    body: comment.status === 'visible' ? comment.body : '[Comment hidden]',
    createdAt: comment.createdAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 6. Collab Post DTO
// ---------------------------------------------------------------------------
export interface PublicCollabPostDto {
  id: string;
  authorHandle: string;
  title: string;
  description: string;
  tags: string[];
  spotsTotal: number;
  spotsTaken: number;
  status: string;
  createdAt: string;
}

export function toPublicCollabPost(
  collab: typeof collabPosts.$inferSelect,
  author: { handle: string },
): PublicCollabPostDto {
  return {
    id: collab.id,
    authorHandle: author.handle,
    title: collab.title,
    description: collab.description,
    tags: collab.tags,
    spotsTotal: collab.spotsTotal,
    spotsTaken: collab.spotsTaken,
    status: collab.status,
    createdAt: collab.createdAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 7. Room Request DTO
// ---------------------------------------------------------------------------
export interface PublicRoomRequestDto {
  id: string;
  name: string;
  purpose: string;
  status: string;
  requesterHandle: string;
  createdAt: string;
}

export function toPublicRoomRequest(
  req: typeof roomRequests.$inferSelect,
  requester: { handle: string },
): PublicRoomRequestDto {
  return {
    id: req.id,
    name: req.name,
    purpose: req.purpose,
    status: req.status,
    requesterHandle: requester.handle,
    createdAt: req.createdAt.toISOString(),
  };
}