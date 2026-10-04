import { z } from 'zod';

export const COLLAB_CATEGORIES = [
  'Hackathon',
  'Study group',
  'Side project',
  'Research',
  'Startup',
  'Club or event',
  'Other',
] as const;

export type CollabCategory = (typeof COLLAB_CATEGORIES)[number];

export const COLLAB_MEETING_MODES = ['Online', 'On campus', 'Both'] as const;
export type CollabMeetingMode = (typeof COLLAB_MEETING_MODES)[number];

// 1. Collab Profile DTO (Separated from main AtriaFiles handle)
export interface CollabProfileDto {
  id: string;
  displayName: string;
  semester: number;
  branch: string;
  skills: string[];
  avatarSeed: number;
  createdAt: string;
  canChangeName: boolean;
}

export const createCollabProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(24, 'Name cannot exceed 24 characters')
    .regex(/^[a-zA-Z0-9\s-]+$/, 'Name can only contain letters, numbers, spaces, and hyphens'),
  semester: z.number().int().min(1).max(8).default(1),
  branch: z.string().trim().min(2).max(32).default('Computer Science'),
  skills: z.array(z.string().trim().max(20)).max(6).default([]),
});

// 2. Collab Post DTO (Public view shows NO handle, NO user_id, NO author_id)
export interface CollabPostDto {
  id: string;
  title: string;
  description: string;
  category: string;
  semester: number;
  branch: string;
  meetingMode: string;
  tags: string[];
  spotsTotal: number;
  spotsTaken: number;
  spotsLeft: number;
  status: 'open' | 'full' | 'closed' | 'expired' | 'completed';
  deadline: string;
  postedByLabel: string; // E.g., "Posted by a Sem 5 · CSE student"
  isCreator: boolean;
  hasRequested?: boolean | undefined;
  isMember?: boolean | undefined;
  threadRoomSlug?: string | undefined;
  createdAt: string;
}

export const createCollabPostSchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(80, 'Title cannot exceed 80 characters'),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(1000, 'Description cannot exceed 1000 characters'),
  category: z.enum(COLLAB_CATEGORIES).default('Side project'),
  semester: z.number().int().min(1).max(8).default(1),
  branch: z.string().trim().min(2).max(32).default('Computer Science'),
  meetingMode: z.enum(COLLAB_MEETING_MODES).default('Online'),
  tags: z.array(z.string().trim().max(20)).max(5).default([]),
  spotsTotal: z.number().int().min(1).max(10).default(3),
  deadlineDays: z.number().int().min(7).max(90).default(30),
});

// 3. Collab Request DTO
export interface CollabRequestDto {
  id: string;
  collabId: string;
  requesterProfile: {
    id: string;
    displayName: string;
    semester: number;
    branch: string;
    skills: string[];
    avatarSeed: number;
  };
  note?: string | undefined;
  status: 'pending' | 'accepted' | 'declined' | 'expired';
  createdAt: string;
}

export const createCollabRequestSchema = z.object({
  note: z.string().trim().max(200).optional(),
});

// 4. Collab Member DTO
export interface CollabMemberDto {
  userId: string;
  profileId: string;
  displayName: string;
  semester: number;
  branch: string;
  avatarSeed: number;
  isCreator: boolean;
  joinedAt: string;
}
