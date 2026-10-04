import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  smallint,
  bigint,
  bigserial,
  timestamp,
  boolean,
  jsonb,
  date,
  uniqueIndex,
  index,
  primaryKey,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import {
  userRoleEnum,
  userAffiliationEnum,
  verificationLevelEnum,
  userStatusEnum,
  roomTypeEnum,
  messageStatusEnum,
  confessionStatusEnum,
  commentStatusEnum,
  reactionTargetTypeEnum,
  collabStatusEnum,
  feedbackStatusEnum,
  stageStatusEnum,
  stageModStatusEnum,
  stageQuestionStatusEnum,
  pairRequestStatusEnum,
  pairStatusEnum,
  reportReasonEnum,
  reportStatusEnum,
  roomRequestStatusEnum,
  protectedTermKindEnum,
} from './enums.js';

// ---------------------------------------------------------------------------
// 1. Users
// ---------------------------------------------------------------------------
export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    // Strictly HMAC-SHA256 hex string — never plaintext email
    emailHash: varchar('email_hash', { length: 64 }).notNull(),
    emailHashVersion: smallint('email_hash_version').notNull().default(1),
    // AES-256 encrypted email for transactional alerts (DMs, collab, popular posts)
    deliveryEmailEncrypted: text('delivery_email_encrypted'),
    // Anonymous handle e.g. "RedFox42"
    handle: varchar('handle', { length: 32 }).notNull(),
    avatarConfig: jsonb('avatar_config'),
    role: userRoleEnum('role').notNull().default('member'),
    affiliation: userAffiliationEnum('affiliation').notNull().default('student'),
    verificationLevel: verificationLevelEnum('verification_level').notNull().default('college_email'),
    cohortYear: smallint('cohort_year'),
    branchCode: text('branch_code'),
    showCohortTag: boolean('show_cohort_tag').notNull().default(false),
    status: userStatusEnum('status').notNull().default('active'),
    isDemo: boolean('is_demo').notNull().default(false),
    isTest: boolean('is_test').notNull().default(false),
    avatarLockedUntil: timestamp('avatar_locked_until', { withTimezone: true }),
    rulesAcceptedAt: timestamp('rules_accepted_at', { withTimezone: true }),
    handleChangedAt: timestamp('handle_changed_at', { withTimezone: true }),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex('users_email_hash_idx').on(table.emailHash),
    uniqueIndex('users_handle_idx').on(table.handle),
    index('users_role_status_idx').on(table.role, table.status),
    index('users_affiliation_idx').on(table.affiliation),
    index('users_cohort_branch_idx').on(table.cohortYear, table.branchCode),
    index('users_created_at_idx').on(table.createdAt),
  ],
);

// ---------------------------------------------------------------------------
// 2. Handle History & Reserved Handles
// ---------------------------------------------------------------------------
export const handleHistory = pgTable(
  'handle_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    oldHandle: varchar('old_handle', { length: 32 }).notNull(),
    newHandle: varchar('new_handle', { length: 32 }).notNull(),
    changedAt: timestamp('changed_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    reservedUntil: timestamp('reserved_until', { withTimezone: true }).notNull(),
  },
  (table) => [
    index('handle_history_user_id_idx').on(table.userId),
    index('handle_history_old_handle_idx').on(table.oldHandle),
    index('handle_history_reserved_until_idx').on(table.reservedUntil),
  ],
);

// ---------------------------------------------------------------------------
// 3. User Privacy Preferences
// ---------------------------------------------------------------------------
export const privacySettings = pgTable(
  'privacy_settings',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    profileVisibility: varchar('profile_visibility', { length: 16 })
      .notNull()
      .default('everyone'), // 'everyone' | 'hidden'
    showKarma: boolean('show_karma').notNull().default(true),
    showStats: boolean('show_stats').notNull().default(true),
    showBadges: boolean('show_badges').notNull().default(true),
    showActiveRooms: boolean('show_active_rooms').notNull().default(false),
    showOnlineStatus: boolean('show_online_status').notNull().default(false),
    allowDmRequests: varchar('allow_dm_requests', { length: 16 })
      .notNull()
      .default('everyone'), // 'everyone' | 'nobody'
    hideNotificationPreviews: boolean('hide_notification_previews')
      .notNull()
      .default(false),
    whoCanMentionMe: varchar('who_can_mention_me', { length: 24 })
      .notNull()
      .default('everyone'), // 'everyone' | 'replied' | 'nobody'
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index('privacy_settings_user_id_idx').on(table.userId)],
);

// ---------------------------------------------------------------------------
// 4. Karma Events Ledger & Anti-Abuse
// ---------------------------------------------------------------------------
export const karmaEvents = pgTable(
  'karma_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    sourceType: varchar('source_type', { length: 32 }).notNull(), // 'reaction', 'collab_join', 'collab_complete', 'good_post', 'daily_message', 'mod_penalty', 'harassment_penalty', 'reversal'
    sourceId: varchar('source_id', { length: 64 }).notNull(),
    delta: integer('delta').notNull(),
    reason: varchar('reason', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('karma_events_user_id_idx').on(table.userId),
    index('karma_events_user_actor_created_idx').on(
      table.userId,
      table.actorId,
      table.createdAt,
    ),
    index('karma_events_source_lookup_idx').on(
      table.sourceType,
      table.sourceId,
    ),
    index('karma_events_created_at_idx').on(table.createdAt),
  ],
);

// ---------------------------------------------------------------------------
// 5. User Stats (Denormalized & Cached Counts)
// ---------------------------------------------------------------------------
export const userStats = pgTable(
  'user_stats',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    karma: integer('karma').notNull().default(0),
    messagesSent: integer('messages_sent').notNull().default(0),
    commentsSent: integer('comments_sent').notNull().default(0),
    reactionsReceived: integer('reactions_received').notNull().default(0), // Excludes confessions
    reactionsGiven: integer('reactions_given').notNull().default(0),
    confessionReactionsReceived: integer('confession_reactions_received')
      .notNull()
      .default(0), // PRIVATE counter
    projectsStarted: integer('projects_started').notNull().default(0),
    projectsJoined: integer('projects_joined').notNull().default(0),
    daysActive: integer('days_active').notNull().default(1),
    currentStreak: integer('current_streak').notNull().default(1),
    longestStreak: integer('longest_streak').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index('user_stats_karma_idx').on(table.karma)],
);

// ---------------------------------------------------------------------------
// 6. User Activity Days (For Timezone-Aware Streaks)
// ---------------------------------------------------------------------------
export const userActivityDays = pgTable(
  'user_activity_days',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    day: date('day').notNull(), // 'YYYY-MM-DD' formatted in Asia/Kolkata
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.day] }),
    index('user_activity_days_user_day_idx').on(table.userId, table.day),
  ],
);

// ---------------------------------------------------------------------------
// 7. Data Exports (Asynchronous JSON Exports)
// ---------------------------------------------------------------------------
export const dataExports = pgTable(
  'data_exports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: varchar('status', { length: 16 }).notNull().default('pending'), // 'pending' | 'ready' | 'failed'
    dataPayload: jsonb('data_payload'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    index('data_exports_user_id_idx').on(table.userId),
    index('data_exports_created_at_idx').on(table.createdAt),
  ],
);

// ---------------------------------------------------------------------------
// 8. User Strikes (Account Penalties)
// ---------------------------------------------------------------------------
export const userStrikes = pgTable(
  'user_strikes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    actionBy: uuid('action_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    severity: varchar('severity', { length: 32 }).notNull(), // 'warning' | 'mute_24h' | 'mute_7d' | 'ban'
    reason: text('reason').notNull(),
    reportId: uuid('report_id'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(), // 60-day decay
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('user_strikes_user_id_idx').on(table.userId),
    index('user_strikes_expires_at_idx').on(table.expiresAt),
  ],
);

// ---------------------------------------------------------------------------
// 9. Content Appeals
// ---------------------------------------------------------------------------
export const contentAppeals = pgTable(
  'content_appeals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reportId: uuid('report_id').notNull(),
    originalModId: uuid('original_mod_id'),
    reason: text('reason').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('pending'), // 'pending' | 'granted' | 'rejected'
    decidedBy: uuid('decided_by').references(() => users.id, {
      onDelete: 'set null',
    }), // Different mod / admin
    decisionNote: text('decision_note'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => [
    index('content_appeals_user_id_idx').on(table.userId),
    index('content_appeals_status_idx').on(table.status),
  ],
);

// ---------------------------------------------------------------------------
// 10. Sessions
// ---------------------------------------------------------------------------
export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    userAgentHash: varchar('user_agent_hash', { length: 64 }),
    userAgentLabel: varchar('user_agent_label', { length: 128 }),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('sessions_user_id_idx').on(table.userId),
    uniqueIndex('sessions_token_hash_idx').on(table.tokenHash),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
);

// ---------------------------------------------------------------------------
// 11. OTP Codes
// ---------------------------------------------------------------------------
export const otpCodes = pgTable(
  'otp_codes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    emailHash: varchar('email_hash', { length: 64 }).notNull(),
    codeHash: varchar('code_hash', { length: 64 }).notNull(),
    attempts: integer('attempts').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('otp_codes_email_hash_idx').on(table.emailHash),
    index('otp_codes_expires_at_idx').on(table.expiresAt),
  ],
);

// ---------------------------------------------------------------------------
// 12. Rooms
// ---------------------------------------------------------------------------
export const rooms = pgTable(
  'rooms',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 64 }).notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    description: text('description').notNull().default(''),
    rulesBlurb: text('rules_blurb'),
    pinnedMessage: text('pinned_message'),
    type: roomTypeEnum('type').notNull().default('chat'),
    isLocked: boolean('is_locked').notNull().default(false),
    isArchived: boolean('is_archived').notNull().default(false),
    allowedAffiliations: jsonb('allowed_affiliations').notNull().default(['student', 'alumni', 'mod', 'admin']),
    showCohortTags: boolean('show_cohort_tags').notNull().default(true),
    config: jsonb('config'),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex('rooms_slug_idx').on(table.slug),
    index('rooms_type_idx').on(table.type),
    index('rooms_created_by_idx').on(table.createdBy),
  ],
);

// ---------------------------------------------------------------------------
// 13. Room Members
// ---------------------------------------------------------------------------
export const roomMembers = pgTable(
  'room_members',
  {
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: varchar('role', { length: 32 }).notNull().default('member'),
    joinedAt: timestamp('joined_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    primaryKey({ columns: [table.roomId, table.userId] }),
    index('room_members_user_id_idx').on(table.userId),
  ],
);

// ---------------------------------------------------------------------------
// 14. Messages
// ---------------------------------------------------------------------------
export const messages = pgTable(
  'messages',
  {
    id: bigserial('id', { mode: 'bigint' }).primaryKey(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    clientMsgId: varchar('client_msg_id', { length: 64 }),
    replyToId: bigint('reply_to_id', { mode: 'bigint' }),
    status: messageStatusEnum('status').notNull().default('visible'),
    isTest: boolean('is_test').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('messages_room_id_id_idx').on(table.roomId, table.id.desc()),
    index('messages_room_id_created_at_idx').on(
      table.roomId,
      table.createdAt.desc(),
    ),
    index('messages_author_id_idx').on(table.authorId),
    uniqueIndex('messages_author_client_msg_idx').on(
      table.authorId,
      table.clientMsgId,
    ),
  ],
);

// ---------------------------------------------------------------------------
// 15. Confessions
// ---------------------------------------------------------------------------
export const confessions = pgTable(
  'confessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sequentialId: bigserial('sequential_id', { mode: 'bigint' }).notNull(),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    targetName: varchar('target_name', { length: 32 }),
    targetBranch: varchar('target_branch', { length: 32 }),
    targetSection: varchar('target_section', { length: 8 }),
    category: varchar('category', { length: 32 }).notNull().default('Wholesome'),
    body: text('body').notNull(),
    status: confessionStatusEnum('status').notNull().default('approved'),
    isShareable: boolean('is_shareable').notNull().default(true),
    isSelfHarm: boolean('is_self_harm').notNull().default(false),
    score: integer('score').notNull().default(0),
    upvoteCount: integer('upvote_count').notNull().default(0),
    downvoteCount: integer('downvote_count').notNull().default(0),
    commentCount: integer('comment_count').notNull().default(0),
    reactionCount: integer('reaction_count').notNull().default(0),
    isTest: boolean('is_test').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('confessions_status_score_idx').on(table.status, table.score.desc()),
    index('confessions_status_created_at_idx').on(
      table.status,
      table.createdAt.desc(),
    ),
    index('confessions_author_id_idx').on(table.authorId),
    index('confessions_sequential_id_idx').on(table.sequentialId),
  ],
);

// ---------------------------------------------------------------------------
// 15b. Confession Votes (Reddit-Style Up/Down Votes)
// ---------------------------------------------------------------------------
export const confessionVotes = pgTable(
  'confession_votes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    confessionId: uuid('confession_id')
      .notNull()
      .references(() => confessions.id, { onDelete: 'cascade' }),
    vote: smallint('vote').notNull(), // +1 up, -1 down
    isTest: boolean('is_test').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex('confession_votes_user_confession_idx').on(table.userId, table.confessionId),
    index('confession_votes_confession_idx').on(table.confessionId),
  ],
);

// ---------------------------------------------------------------------------
// 16. Comments
// ---------------------------------------------------------------------------
export const comments = pgTable(
  'comments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    confessionId: uuid('confession_id')
      .notNull()
      .references(() => confessions.id, { onDelete: 'cascade' }),
    parentId: uuid('parent_id'),
    depth: integer('depth').notNull().default(0),
    path: text('path').notNull().default(''),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    aliasNumber: integer('alias_number').notNull().default(1),
    isOp: boolean('is_op').notNull().default(false),
    upvoteCount: integer('upvote_count').notNull().default(0),
    downvoteCount: integer('downvote_count').notNull().default(0),
    status: commentStatusEnum('status').notNull().default('visible'),
    isTest: boolean('is_test').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('comments_confession_id_idx').on(table.confessionId),
    index('comments_parent_id_idx').on(table.parentId),
    index('comments_depth_idx').on(table.confessionId, table.depth),
    index('comments_path_idx').on(table.path),
    index('comments_author_id_idx').on(table.authorId),
    index('comments_created_at_idx').on(table.createdAt),
  ],
);

// ---------------------------------------------------------------------------
// 16b. Comment Votes
// ---------------------------------------------------------------------------
export const commentVotes = pgTable(
  'comment_votes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    commentId: uuid('comment_id')
      .notNull()
      .references(() => comments.id, { onDelete: 'cascade' }),
    vote: smallint('vote').notNull(), // +1 up, -1 down
    isTest: boolean('is_test').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex('comment_votes_user_comment_idx').on(table.userId, table.commentId),
  ],
);

// ---------------------------------------------------------------------------
// 17. Reactions
// ---------------------------------------------------------------------------
export const reactions = pgTable(
  'reactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    targetType: reactionTargetTypeEnum('target_type').notNull(),
    targetId: varchar('target_id', { length: 64 }).notNull(),
    emoji: varchar('emoji', { length: 16 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex('reactions_user_target_emoji_unique').on(
      table.userId,
      table.targetType,
      table.targetId,
      table.emoji,
    ),
    index('reactions_target_lookup_idx').on(table.targetType, table.targetId),
    index('reactions_user_id_idx').on(table.userId),
  ],
);

// ---------------------------------------------------------------------------
// 17b. Collab Profiles (Separate Identity for Project Collaboration)
// ---------------------------------------------------------------------------
export const collabProfiles = pgTable(
  'collab_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    displayName: varchar('display_name', { length: 24 }).notNull(),
    semester: smallint('semester').notNull().default(1),
    branch: varchar('branch', { length: 32 }).notNull().default('Computer Science'),
    skills: text('skills').array().notNull().default(sql`'{}'::text[]`),
    avatarSeed: integer('avatar_seed').notNull().default(42),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    nameChangedAt: timestamp('name_changed_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('collab_profiles_user_id_idx').on(table.userId),
  ],
);

// ---------------------------------------------------------------------------
// 18. Collab Posts
// ---------------------------------------------------------------------------
export const collabPosts = pgTable(
  'collab_posts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    creatorProfileId: uuid('creator_profile_id').references(() => collabProfiles.id, { onDelete: 'cascade' }),
    category: varchar('category', { length: 32 }).notNull().default('Side project'),
    semester: smallint('semester').notNull().default(1),
    branch: varchar('branch', { length: 32 }).notNull().default('Computer Science'),
    meetingMode: varchar('meeting_mode', { length: 16 }).notNull().default('Online'),
    title: varchar('title', { length: 100 }).notNull(),
    description: text('description').notNull().default(''),
    tags: text('tags').array().notNull().default(sql`'{}'::text[]`),
    spotsTotal: integer('spots_total').notNull().default(3),
    spotsTaken: integer('spots_taken').notNull().default(1),
    status: collabStatusEnum('status').notNull().default('open'),
    isTest: boolean('is_test').notNull().default(false),
    deadline: timestamp('deadline', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP + interval '30 days'`),
    threadRoomId: uuid('thread_room_id').references(() => rooms.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('collab_posts_status_created_idx').on(
      table.status,
      table.createdAt.desc(),
    ),
    index('collab_posts_author_id_idx').on(table.authorId),
    index('collab_posts_creator_profile_id_idx').on(table.creatorProfileId),
  ],
);

// ---------------------------------------------------------------------------
// 18b. Collab Requests (Request to Join Flow)
// ---------------------------------------------------------------------------
export const collabRequests = pgTable(
  'collab_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    collabId: uuid('collab_id')
      .notNull()
      .references(() => collabPosts.id, { onDelete: 'cascade' }),
    requesterProfileId: uuid('requester_profile_id')
      .notNull()
      .references(() => collabProfiles.id, { onDelete: 'cascade' }),
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    note: varchar('note', { length: 200 }),
    isTest: boolean('is_test').notNull().default(false),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP + interval '14 days'`),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('collab_requests_collab_id_idx').on(table.collabId),
    index('collab_requests_requester_profile_idx').on(table.requesterProfileId),
  ],
);

// ---------------------------------------------------------------------------
// 18c. Collab Blocks (Silent requester block by profile)
// ---------------------------------------------------------------------------
export const collabBlocks = pgTable(
  'collab_blocks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    blockerProfileId: uuid('blocker_profile_id')
      .notNull()
      .references(() => collabProfiles.id, { onDelete: 'cascade' }),
    blockedProfileId: uuid('blocked_profile_id')
      .notNull()
      .references(() => collabProfiles.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex('collab_blocks_unique_idx').on(table.blockerProfileId, table.blockedProfileId),
  ],
);

// ---------------------------------------------------------------------------
// 19. Collab Members
// ---------------------------------------------------------------------------
export const collabMembers = pgTable(
  'collab_members',
  {
    collabId: uuid('collab_id')
      .notNull()
      .references(() => collabPosts.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    profileId: uuid('profile_id')
      .references(() => collabProfiles.id, { onDelete: 'cascade' }),
    isTest: boolean('is_test').notNull().default(false),
    joinedAt: timestamp('joined_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    primaryKey({ columns: [table.collabId, table.userId] }),
    index('collab_members_user_id_idx').on(table.userId),
  ],
);

// ---------------------------------------------------------------------------
// 19b. Feedback Posts (Brutal Feedback Board)
// ---------------------------------------------------------------------------
export const feedbackPosts = pgTable(
  'feedback_posts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    category: varchar('category', { length: 64 }).notNull(),
    title: varchar('title', { length: 120 }).notNull(),
    body: text('body').notNull(),
    status: feedbackStatusEnum('status').notNull().default('open'),
    officialNote: text('official_note'),
    upvoteCount: integer('upvote_count').notNull().default(1),
    commentCount: integer('comment_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('feedback_posts_category_idx').on(table.category),
    index('feedback_posts_status_idx').on(table.status),
    index('feedback_posts_created_at_idx').on(table.createdAt.desc()),
    index('feedback_posts_upvotes_idx').on(table.upvoteCount.desc()),
  ],
);

// ---------------------------------------------------------------------------
// 19c. Feedback Votes (Upvote only: "Same here")
// ---------------------------------------------------------------------------
export const feedbackVotes = pgTable(
  'feedback_votes',
  {
    postId: uuid('post_id')
      .notNull()
      .references(() => feedbackPosts.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    primaryKey({ columns: [table.postId, table.userId] }),
    index('feedback_votes_user_id_idx').on(table.userId),
  ],
);

// ---------------------------------------------------------------------------
// 19d. Feedback Comments
// ---------------------------------------------------------------------------
export const feedbackComments = pgTable(
  'feedback_comments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    postId: uuid('post_id')
      .notNull()
      .references(() => feedbackPosts.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('feedback_comments_post_id_idx').on(table.postId),
    index('feedback_comments_author_id_idx').on(table.authorId),
    index('feedback_comments_created_at_idx').on(table.createdAt),
  ],
);

// ---------------------------------------------------------------------------
// 20. Reports (Unified System with Evidence Snapshots)
// ---------------------------------------------------------------------------
export const reports = pgTable(
  'reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reporterId: uuid('reporter_id')
      .references(() => users.id, { onDelete: 'cascade' }),
    targetType: varchar('target_type', { length: 32 }).notNull(),
    targetId: varchar('target_id', { length: 64 }).notNull(),
    reason: reportReasonEnum('reason').notNull(),
    note: text('note'),
    contextSnapshot: jsonb('context_snapshot').notNull().default({}),
    reporterWeight: integer('reporter_weight').notNull().default(100),
    status: reportStatusEnum('status').notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('reports_status_created_idx').on(table.status, table.createdAt),
    index('reports_target_lookup_idx').on(table.targetType, table.targetId),
    index('reports_reporter_id_idx').on(table.reporterId),
  ],
);

// ---------------------------------------------------------------------------
// 21. Mod Actions Audit Log
// ---------------------------------------------------------------------------
export const modActions = pgTable(
  'mod_actions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    action: varchar('action', { length: 64 }).notNull(),
    targetType: varchar('target_type', { length: 32 }).notNull(),
    targetId: varchar('target_id', { length: 64 }).notNull(),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('mod_actions_actor_id_idx').on(table.actorId),
    index('mod_actions_target_lookup_idx').on(table.targetType, table.targetId),
    index('mod_actions_created_at_idx').on(table.createdAt.desc()),
  ],
);

// ---------------------------------------------------------------------------
// 22. Room Requests
// ---------------------------------------------------------------------------
export const roomRequests = pgTable(
  'room_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    requesterId: uuid('requester_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 80 }).notNull(),
    purpose: text('purpose').notNull(),
    status: roomRequestStatusEnum('status').notNull().default('pending'),
    decidedBy: uuid('decided_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    decisionNote: text('decision_note'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('room_requests_status_created_idx').on(table.status, table.createdAt),
    index('room_requests_requester_id_idx').on(table.requesterId),
  ],
);

// ---------------------------------------------------------------------------
// 23. Pair Requests (Replaces DM Requests)
// ---------------------------------------------------------------------------
export const pairRequests = pgTable(
  'pair_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fromUserId: uuid('from_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    toUserId: uuid('to_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: pairRequestStatusEnum('status').notNull().default('pending'),
    sourceRoomId: uuid('source_room_id').references(() => rooms.id, { onDelete: 'set null' }),
    sourceMessageId: bigint('source_message_id', { mode: 'bigint' }),
    initialMessage: text('initial_message'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP + INTERVAL '30 days'`),
  },
  (table) => [
    index('pair_requests_from_to_idx').on(table.fromUserId, table.toUserId),
    index('pair_requests_to_status_idx').on(table.toUserId, table.status),
    index('pair_requests_expires_at_idx').on(table.expiresAt),
  ],
);

// ---------------------------------------------------------------------------
// 23b. Pairs (Active Pairings)
// ---------------------------------------------------------------------------
export const pairs = pgTable(
  'pairs',
  {
    userLow: uuid('user_low')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    userHigh: uuid('user_high')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    threadId: uuid('thread_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    status: pairStatusEnum('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    primaryKey({ columns: [table.userLow, table.userHigh] }),
    index('pairs_user_low_idx').on(table.userLow),
    index('pairs_user_high_idx').on(table.userHigh),
    index('pairs_thread_id_idx').on(table.threadId),
  ],
);

// ---------------------------------------------------------------------------
// 24. Blocks
// ---------------------------------------------------------------------------
export const blocks = pgTable(
  'blocks',
  {
    blockerId: uuid('blocker_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    blockedId: uuid('blocked_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    primaryKey({ columns: [table.blockerId, table.blockedId] }),
    index('blocks_blocker_id_idx').on(table.blockerId),
    index('blocks_blocked_id_idx').on(table.blockedId),
  ],
);

// ---------------------------------------------------------------------------
// 25. Notifications
// ---------------------------------------------------------------------------
export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 48 }).notNull(),
    payload: jsonb('payload').notNull().default({}),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('notifications_user_id_read_at_idx').on(
      table.userId,
      table.readAt,
      table.createdAt.desc(),
    ),
    index('notifications_created_at_idx').on(table.createdAt),
  ],
);

// ---------------------------------------------------------------------------
// 26. Room Reads
// ---------------------------------------------------------------------------
export const roomReads = pgTable(
  'room_reads',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    lastReadMessageId: bigserial('last_read_message_id', {
      mode: 'bigint',
    }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.roomId] }),
    index('room_reads_user_id_idx').on(table.userId),
  ],
);

// ---------------------------------------------------------------------------
// 27. Protected Terms
// ---------------------------------------------------------------------------
export const protectedTerms = pgTable(
  'protected_terms',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    term: varchar('term', { length: 128 }).notNull(),
    kind: protectedTermKindEnum('kind').notNull().default('name'),
    addedBy: uuid('added_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex('protected_terms_term_kind_unique').on(table.term, table.kind),
    index('protected_terms_kind_idx').on(table.kind),
  ],
);

// ---------------------------------------------------------------------------
// 28. Settings (Key-Value Store)
// ---------------------------------------------------------------------------
export const settings = pgTable(
  'settings',
  {
    key: varchar('key', { length: 64 }).primaryKey(),
    value: jsonb('value').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index('settings_key_idx').on(table.key)],
);

// ---------------------------------------------------------------------------
// 29. Voice Channels
// ---------------------------------------------------------------------------
export const voiceChannels = pgTable(
  'voice_channels',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 64 }).notNull().unique(),
    name: varchar('name', { length: 80 }).notNull(),
    description: text('description').notNull().default(''),
    isDefault: boolean('is_default').notNull().default(false),
    isLocked: boolean('is_locked').notNull().default(false),
    maxParticipants: integer('max_participants').notNull().default(25),
    allowedAffiliations: jsonb('allowed_affiliations').notNull().default(['student', 'faculty', 'staff', 'alumni']),
    linkedRoomId: uuid('linked_room_id').references(() => rooms.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex('voice_channels_slug_idx').on(table.slug),
    index('voice_channels_default_idx').on(table.isDefault),
  ],
);

// ---------------------------------------------------------------------------
// 30. Voice Bans
// ---------------------------------------------------------------------------
export const voiceBans = pgTable(
  'voice_bans',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    channelSlug: varchar('channel_slug', { length: 64 }).notNull(), // 'global' or room slug
    until: timestamp('until', { withTimezone: true }), // null = permanent
    reason: text('reason').notNull().default('Voice moderation action'),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('voice_bans_user_channel_idx').on(table.userId, table.channelSlug),
    index('voice_bans_until_idx').on(table.until),
  ],
);

// ---------------------------------------------------------------------------
// 30b. Voice Presence (Server Source of Truth)
// ---------------------------------------------------------------------------
export const voicePresence = pgTable(
  'voice_presence',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    channelSlug: varchar('channel_slug', { length: 64 }).notNull(),
    identity: varchar('identity', { length: 64 }).notNull(),
    isMuted: boolean('is_muted').notNull().default(true),
    isDeafened: boolean('is_deafened').notNull().default(false),
    joinedAt: timestamp('joined_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('voice_presence_channel_idx').on(table.channelSlug),
    index('voice_presence_last_seen_idx').on(table.lastSeenAt),
  ],
);

// ---------------------------------------------------------------------------
// 31. Voice Reports
// ---------------------------------------------------------------------------
export const voiceReports = pgTable(
  'voice_reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    channelSlug: varchar('channel_slug', { length: 64 }).notNull(),
    reason: text('reason').notNull(),
    details: text('details'),
    participantSnapshot: jsonb('participant_snapshot').notNull().default([]), // List of handles & mic-holding states
    status: varchar('status', { length: 32 }).notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('voice_reports_channel_idx').on(table.channelSlug),
    index('voice_reports_status_idx').on(table.status),
  ],
);

// ---------------------------------------------------------------------------
// 32. Stages (Scheduled & Live Audio Events)
// ---------------------------------------------------------------------------
export const stages = pgTable(
  'stages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    hostId: uuid('host_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 80 }).notNull(),
    description: text('description').notNull().default(''),
    category: varchar('category', { length: 64 }).notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    durationMinutes: integer('duration_minutes').notNull().default(60),
    expectedSize: integer('expected_size').notNull().default(20),
    maxSpeakers: integer('max_speakers').notNull().default(8),
    allowQuestions: boolean('allow_questions').notNull().default(true),
    facultyAllowed: boolean('faculty_allowed').notNull().default(true),
    status: stageStatusEnum('status').notNull().default('pending_review'),
    adminNote: text('admin_note'),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    startedAt: timestamp('started_at', { withTimezone: true }),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    peakListeners: integer('peak_listeners').notNull().default(0),
    speakerCount: integer('speaker_count').notNull().default(1),
    linkedRoomId: uuid('linked_room_id').references(() => rooms.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('stages_status_starts_at_idx').on(table.status, table.startsAt),
    index('stages_host_id_idx').on(table.hostId),
    index('stages_category_idx').on(table.category),
  ],
);

// ---------------------------------------------------------------------------
// 33. Stage Moderators
// ---------------------------------------------------------------------------
export const stageModerators = pgTable(
  'stage_moderators',
  {
    stageId: uuid('stage_id')
      .notNull()
      .references(() => stages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: stageModStatusEnum('status').notNull().default('invited'),
    invitedAt: timestamp('invited_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.stageId, table.userId] }),
    index('stage_moderators_user_id_idx').on(table.userId),
  ],
);

// ---------------------------------------------------------------------------
// 34. Stage Reminders
// ---------------------------------------------------------------------------
export const stageReminders = pgTable(
  'stage_reminders',
  {
    stageId: uuid('stage_id')
      .notNull()
      .references(() => stages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    primaryKey({ columns: [table.stageId, table.userId] }),
    index('stage_reminders_user_id_idx').on(table.userId),
  ],
);

// ---------------------------------------------------------------------------
// 35. Stage Questions (Q&A)
// ---------------------------------------------------------------------------
export const stageQuestions = pgTable(
  'stage_questions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    stageId: uuid('stage_id')
      .notNull()
      .references(() => stages.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: varchar('body', { length: 200 }).notNull(),
    upvotes: integer('upvotes').notNull().default(1),
    pinned: boolean('pinned').notNull().default(false),
    status: stageQuestionStatusEnum('status').notNull().default('open'),
    showHandle: boolean('show_handle').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('stage_questions_stage_status_idx').on(table.stageId, table.status),
    index('stage_questions_upvotes_idx').on(table.upvotes.desc()),
  ],
);

// ---------------------------------------------------------------------------
// 36. Stage Bans
// ---------------------------------------------------------------------------
export const stageBans = pgTable(
  'stage_bans',
  {
    stageId: uuid('stage_id')
      .notNull()
      .references(() => stages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reason: text('reason').notNull().default('Removed from stage'),
    bannedBy: uuid('banned_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    primaryKey({ columns: [table.stageId, table.userId] }),
    index('stage_bans_user_id_idx').on(table.userId),
  ],
);
