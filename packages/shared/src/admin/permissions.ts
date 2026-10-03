import { z } from 'zod';

export type UserRole = 'member' | 'mod' | 'admin';

export interface AdminPermission {
  canReviewQueue: boolean;
  canHideRestoreContent: boolean;
  canDeleteContent: boolean;
  canMuteUser: boolean;
  canWarnUser: boolean;
  canApproveConfessions: boolean;
  canResolveAppeals: boolean;
  canBanUser: boolean;
  canShadowBanUser: boolean;
  canChangeUserRole: boolean;
  canManageRooms: boolean;
  canManageSettings: boolean;
  canManageOnboarding: boolean;
  canManageProtectedTerms: boolean;
  canManageAnnouncements: boolean;
  canExportData: boolean;
  canToggleKillSwitches: boolean;
}

export const ROLE_PERMISSIONS: Record<UserRole, AdminPermission> = {
  member: {
    canReviewQueue: false,
    canHideRestoreContent: false,
    canDeleteContent: false,
    canMuteUser: false,
    canWarnUser: false,
    canApproveConfessions: false,
    canResolveAppeals: false,
    canBanUser: false,
    canShadowBanUser: false,
    canChangeUserRole: false,
    canManageRooms: false,
    canManageSettings: false,
    canManageOnboarding: false,
    canManageProtectedTerms: false,
    canManageAnnouncements: false,
    canExportData: false,
    canToggleKillSwitches: false,
  },
  mod: {
    canReviewQueue: true,
    canHideRestoreContent: true,
    canDeleteContent: true,
    canMuteUser: true, // Up to 24h
    canWarnUser: true,
    canApproveConfessions: true,
    canResolveAppeals: true, // If not original mod
    canBanUser: false, // Requires Admin or 2-mod consensus
    canShadowBanUser: false,
    canChangeUserRole: false,
    canManageRooms: false,
    canManageSettings: false,
    canManageOnboarding: false,
    canManageProtectedTerms: false,
    canManageAnnouncements: false,
    canExportData: false,
    canToggleKillSwitches: false,
  },
  admin: {
    canReviewQueue: true,
    canHideRestoreContent: true,
    canDeleteContent: true,
    canMuteUser: true,
    canWarnUser: true,
    canApproveConfessions: true,
    canResolveAppeals: true,
    canBanUser: true,
    canShadowBanUser: true,
    canChangeUserRole: true,
    canManageRooms: true,
    canManageSettings: true,
    canManageOnboarding: true,
    canManageProtectedTerms: true,
    canManageAnnouncements: true,
    canExportData: true,
    canToggleKillSwitches: true,
  },
};

export function hasAdminPermission(
  role: UserRole,
  permission: keyof AdminPermission,
): boolean {
  return Boolean(ROLE_PERMISSIONS[role]?.[permission]);
}

// ---------------------------------------------------------------------------
// DTO Schemas for Admin Operations
// ---------------------------------------------------------------------------

export const adminActionInputSchema = z.object({
  targetType: z.enum(['message', 'confession', 'comment', 'collab', 'user', 'room_request', 'appeal', 'unclassified']),
  targetId: z.string(),
  action: z.string(),
  reason: z.string().optional(),
  note: z.string().optional(),
  durationMinutes: z.number().optional(),
  reAuthToken: z.string().optional(),
});

export const inviteBatchCreateSchema = z.object({
  label: z.string().min(2).max(128),
  cohortYear: z.number().min(2000).max(2100),
  branchCode: z.string().optional(),
  maxUses: z.number().min(1).max(1000).default(50),
  expiresInDays: z.number().min(1).max(365).default(30),
  restrictions: z
    .object({
      noDms: z.boolean().default(true),
      noLinks: z.boolean().default(true),
      noCollabCreation: z.boolean().default(true),
    })
    .default({ noDms: true, noLinks: true, noCollabCreation: true }),
  isTrusted: z.boolean().default(false),
});
