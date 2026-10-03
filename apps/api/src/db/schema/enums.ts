import { pgEnum } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['member', 'mod', 'admin']);

export const userAffiliationEnum = pgEnum('user_affiliation', [
  'student',
  'faculty',
  'staff',
  'alumni',
  'pending',
]);

export const verificationLevelEnum = pgEnum('verification_level', [
  'college_email',
  'invite_code',
  'admin_approved',
]);

export const userStatusEnum = pgEnum('user_status', [
  'active',
  'shadow_banned',
  'banned',
]);

export const feedbackStatusEnum = pgEnum('feedback_status', [
  'open',
  'seen',
  'in_progress',
  'resolved',
  'wont_fix',
]);

export const stageStatusEnum = pgEnum('stage_status', [
  'draft',
  'pending_review',
  'changes_requested',
  'approved',
  'live',
  'ended',
  'cancelled',
  'rejected',
  'expired',
]);

export const stageModStatusEnum = pgEnum('stage_mod_status', [
  'invited',
  'accepted',
  'declined',
]);

export const stageQuestionStatusEnum = pgEnum('stage_question_status', [
  'open',
  'pinned',
  'answered',
  'hidden',
]);

export const roomTypeEnum = pgEnum('room_type', [
  'chat',
  'cards_confession',
  'cards_collab',
  'feedback',
  'dm',
  'collab_thread',
]);

export const messageStatusEnum = pgEnum('message_status', [
  'visible',
  'hidden',
  'deleted',
]);

export const confessionStatusEnum = pgEnum('confession_status', [
  'pending',
  'approved',
  'rejected',
  'hidden',
]);

export const commentStatusEnum = pgEnum('comment_status', [
  'visible',
  'hidden',
  'deleted',
]);

export const reactionTargetTypeEnum = pgEnum('reaction_target_type', [
  'message',
  'confession',
  'comment',
]);

export const collabStatusEnum = pgEnum('collab_status', [
  'open',
  'full',
  'closed',
]);

export const reportReasonEnum = pgEnum('report_reason', [
  'real_name',
  'phone_or_social',
  'harassment',
  'hate_speech',
  'spam',
  'other',
]);

export const reportStatusEnum = pgEnum('report_status', [
  'open',
  'actioned',
  'dismissed',
]);

export const roomRequestStatusEnum = pgEnum('room_request_status', [
  'pending',
  'approved',
  'rejected',
]);

export const dmRequestStatusEnum = pgEnum('dm_request_status', [
  'pending',
  'accepted',
  'declined',
  'blocked',
]);

export const pairRequestStatusEnum = pgEnum('pair_request_status', [
  'pending',
  'accepted',
  'declined',
  'cancelled',
  'expired',
]);

export const pairStatusEnum = pgEnum('pair_status', [
  'active',
  'unpaired',
]);

export const protectedTermKindEnum = pgEnum('protected_term_kind', [
  'name',
  'banned_word',
]);
