/**
 * Single source of truth for API endpoint definitions and schemas.
 * Used by contract-check to ensure frontend and backend never drift.
 */

export interface ApiEndpointDef {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  description: string;
  authRequired: boolean;
}

export const API_ENDPOINTS: ApiEndpointDef[] = [
  // Health
  { method: 'GET', path: '/api/health', description: 'Health check & default rooms status', authRequired: false },

  // Auth
  { method: 'POST', path: '/api/auth/request-otp', description: 'Request single-use OTP', authRequired: false },
  { method: 'POST', path: '/api/auth/verify-otp', description: 'Verify OTP and create session', authRequired: false },
  { method: 'POST', path: '/api/auth/first-year-request', description: 'Submit first-year admission verification', authRequired: false },
  { method: 'POST', path: '/api/auth/logout', description: 'Logout user session', authRequired: true },
  { method: 'POST', path: '/api/auth/invite', description: 'Redeem ATRIA invite code', authRequired: false },
  { method: 'GET', path: '/api/auth/session', description: 'Current user session state', authRequired: true },

  // Me & Profile
  { method: 'GET', path: '/api/me', description: 'Current authenticated user profile', authRequired: true },
  { method: 'GET', path: '/api/me/stats', description: 'User karma and participation statistics', authRequired: true },
  { method: 'GET', path: '/api/me/pulse', description: 'User pulse metrics and streaks', authRequired: true },
  { method: 'POST', path: '/api/me/reroll-handle', description: 'One-time pseudonym handle reroll', authRequired: true },
  { method: 'POST', path: '/api/me/accept-rules', description: 'Accept community house rules', authRequired: true },
  { method: 'GET', path: '/api/me/confessions', description: 'User authored confessions', authRequired: true },
  { method: 'GET', path: '/api/me/my-confessions', description: 'User authored confessions list', authRequired: true },
  { method: 'GET', path: '/api/me/collabs', description: 'User authored project collabs', authRequired: true },
  { method: 'GET', path: '/api/me/my-collabs', description: 'User authored project collabs list', authRequired: true },
  { method: 'GET', path: '/api/users/:handle', description: 'Public user profile by handle', authRequired: true },
  { method: 'PUT', path: '/api/users/me/avatar', description: 'Update BoringAvatars config', authRequired: true },

  // Settings & Sessions
  { method: 'GET', path: '/api/settings/privacy', description: 'Get user privacy preferences', authRequired: true },
  { method: 'PUT', path: '/api/settings/privacy', description: 'Update user privacy preferences', authRequired: true },
  { method: 'POST', path: '/api/settings/upgrade-email', description: 'Upgrade invite account to college email', authRequired: true },
  { method: 'GET', path: '/api/settings/handle/candidates', description: 'Get candidate handles for change', authRequired: true },
  { method: 'POST', path: '/api/settings/handle/change', description: 'Confirm handle change', authRequired: true },
  { method: 'GET', path: '/api/settings/sessions', description: 'Get active login sessions', authRequired: true },
  { method: 'DELETE', path: '/api/settings/sessions/:id', description: 'Revoke specific session', authRequired: true },
  { method: 'POST', path: '/api/settings/sessions/revoke-all', description: 'Revoke all other sessions', authRequired: true },
  { method: 'POST', path: '/api/settings/data-export', description: 'Request personal data export', authRequired: true },

  // Rooms & Messages
  { method: 'GET', path: '/api/rooms', description: 'List grouped campus rooms', authRequired: true },
  { method: 'GET', path: '/api/rooms/presence', description: 'Get live online presence across rooms', authRequired: false },
  { method: 'GET', path: '/api/rooms/:slug', description: 'Get room metadata by slug', authRequired: true },
  { method: 'GET', path: '/api/rooms/:slug/messages', description: 'Get paginated room messages', authRequired: true },
  { method: 'POST', path: '/api/rooms/:slug/messages', description: 'Post new message to room', authRequired: true },
  { method: 'PATCH', path: '/api/rooms/:slug/messages/:id', description: 'Edit existing message (5m window)', authRequired: true },
  { method: 'DELETE', path: '/api/rooms/:slug/messages/:id', description: 'Soft-delete own message', authRequired: true },
  { method: 'POST', path: '/api/rooms/messages/:id/reactions', description: 'Toggle reaction on message', authRequired: true },
  { method: 'GET', path: '/api/room-requests/my-requests', description: 'List own requested rooms', authRequired: true },
  { method: 'POST', path: '/api/room-requests', description: 'Submit room request', authRequired: true },

  // Confessions
  { method: 'GET', path: '/api/home/hot', description: 'Get top hot trending confession', authRequired: false },
  { method: 'GET', path: '/api/confessions', description: 'Get public approved confessions stream', authRequired: true },
  { method: 'POST', path: '/api/confessions', description: 'Submit confession with anti-correlation delay', authRequired: true },
  { method: 'POST', path: '/api/confessions/:id/vote', description: 'Upvote or downvote confession', authRequired: true },
  { method: 'DELETE', path: '/api/confessions/:id', description: 'Author retraction of confession', authRequired: true },
  { method: 'GET', path: '/api/confessions/:id/comments', description: 'Get anonymous comments on confession', authRequired: true },
  { method: 'POST', path: '/api/confessions/:id/comments', description: 'Post comment with stable alias', authRequired: true },
  { method: 'GET', path: '/api/confessions/comments/:id/replies', description: 'Get child replies for comment', authRequired: true },
  { method: 'POST', path: '/api/confessions/comments/:id/vote', description: 'Vote on comment', authRequired: true },
  { method: 'PATCH', path: '/api/confessions/comments/:id', description: 'Edit comment', authRequired: true },
  { method: 'DELETE', path: '/api/confessions/comments/:id', description: 'Delete comment', authRequired: true },

  // Project Collab
  { method: 'GET', path: '/api/collab/profile', description: 'Get separate collab profile', authRequired: true },
  { method: 'POST', path: '/api/collab/profile', description: 'Create or update collab profile', authRequired: true },
  { method: 'GET', path: '/api/collab/posts', description: 'List public collab projects', authRequired: true },
  { method: 'POST', path: '/api/collab/posts', description: 'Create collab project and thread', authRequired: true },
  { method: 'POST', path: '/api/collab/posts/:id/request', description: 'Request to join collab project', authRequired: true },
  { method: 'GET', path: '/api/collab/posts/:id/requests', description: 'Host view pending requests', authRequired: true },
  { method: 'GET', path: '/api/collab/posts/:id/members', description: 'Get squad members', authRequired: true },
  { method: 'POST', path: '/api/collab/requests/:id/accept', description: 'Host accept join request', authRequired: true },
  { method: 'POST', path: '/api/collab/requests/:id/decline', description: 'Host decline join request', authRequired: true },
  { method: 'POST', path: '/api/collab/requests/:id/block', description: 'Host block join requester', authRequired: true },
  { method: 'POST', path: '/api/collab/posts/:id/kick', description: 'Kick member from squad', authRequired: true },
  { method: 'DELETE', path: '/api/collab/posts/:id', description: 'Host delete project collab listing', authRequired: true },
  { method: 'GET', path: '/api/collab', description: 'List open collaboration posts', authRequired: true },
  { method: 'POST', path: '/api/collab', description: 'Create new project collab listing', authRequired: true },
  { method: 'POST', path: '/api/collab/:id/join', description: 'Request to join collab team', authRequired: true },
  { method: 'POST', path: '/api/collab/:id/leave', description: 'Leave collab team', authRequired: true },
  { method: 'POST', path: '/api/collab/:id/status', description: 'Update collab post lifecycle status', authRequired: true },
  { method: 'POST', path: '/api/collab/:id/complete', description: 'Complete project and award karma', authRequired: true },

  // Brutal Feedback
  { method: 'GET', path: '/api/feedback', description: 'List feedback board posts', authRequired: true },
  { method: 'POST', path: '/api/feedback', description: 'Submit new feedback post', authRequired: true },
  { method: 'POST', path: '/api/feedback/:id/upvote', description: 'Toggle "Same here" upvote', authRequired: true },
  { method: 'POST', path: '/api/feedback/:id/status', description: 'Update status of feedback post', authRequired: true },
  { method: 'GET', path: '/api/feedback/duplicates', description: 'Check keyword duplicates before posting', authRequired: true },
  { method: 'GET', path: '/api/feedback/digest', description: 'Get weekly feedback digest', authRequired: true },

  // Direct Messages & Pairs
  { method: 'GET', path: '/api/dm/unlock-status', description: 'Check DM/Pair unlock status', authRequired: true },
  { method: 'POST', path: '/api/dm/block', description: 'Block a user and unpair', authRequired: true },
  { method: 'POST', path: '/api/dm/unblock', description: 'Unblock a user', authRequired: true },
  { method: 'GET', path: '/api/pairs', description: 'List active pairs & threads', authRequired: true },
  { method: 'GET', path: '/api/pairs/incoming', description: 'List incoming pair requests', authRequired: true },
  { method: 'POST', path: '/api/pairs/request', description: 'Send pair request / auto-match', authRequired: true },
  { method: 'POST', path: '/api/pairs/:id/accept', description: 'Accept pair request', authRequired: true },
  { method: 'POST', path: '/api/pairs/:id/decline', description: 'Silent decline pair request', authRequired: true },
  { method: 'POST', path: '/api/pairs/:id/cancel', description: 'Cancel pending pair request', authRequired: true },
  { method: 'POST', path: '/api/pairs/unpair', description: 'Unpair active 1-on-1 connection', authRequired: true },

  // Voice & Stages
  { method: 'GET', path: '/api/voice/health', description: 'Voice system health & status', authRequired: false },
  { method: 'POST', path: '/api/voice/heartbeat', description: 'Voice client presence heartbeat ping', authRequired: true },
  { method: 'GET', path: '/api/voice/me', description: 'Current user active voice state for resuming', authRequired: true },
  { method: 'GET', path: '/api/voice/channels', description: 'List voice channels with presence', authRequired: true },
  { method: 'POST', path: '/api/voice/channels/:slug/join', description: 'Join voice channel with short-lived token', authRequired: true },
  { method: 'POST', path: '/api/voice/channels/:slug/leave', description: 'Leave voice channel', authRequired: true },
  { method: 'POST', path: '/api/voice/leave', description: 'Leave current voice session', authRequired: true },
  { method: 'POST', path: '/api/voice/webhook', description: 'LiveKit internal webhook receiver', authRequired: false },
  { method: 'POST', path: '/api/voice/channels/:slug/report', description: 'Report voice incident with snapshot', authRequired: true },
  { method: 'POST', path: '/api/voice/mod/ban', description: 'Moderator temporary/permanent voice ban', authRequired: true },
  { method: 'GET', path: '/api/stages', description: 'List upcoming & live scheduled audio stages', authRequired: true },
  { method: 'POST', path: '/api/stages/request', description: 'Request new campus stage event', authRequired: true },
  { method: 'POST', path: '/api/stages/:id/remind', description: 'Toggle reminder for upcoming stage', authRequired: true },
  { method: 'POST', path: '/api/stages/:id/join', description: 'Join live stage session', authRequired: true },
  { method: 'POST', path: '/api/stages/:id/raise-hand', description: 'Listener raise hand to speak', authRequired: true },
  { method: 'POST', path: '/api/stages/:id/lower-hand', description: 'Listener lower hand', authRequired: true },
  { method: 'POST', path: '/api/stages/:id/promote-speaker', description: 'Promote listener to speaker role', authRequired: true },
  { method: 'POST', path: '/api/stages/:id/questions', description: 'Submit Q&A question during stage', authRequired: true },
  { method: 'GET', path: '/api/stages/:id/questions', description: 'List Q&A questions for stage', authRequired: true },

  // Media & GIFs
  { method: 'GET', path: '/api/media/gifs/trending', description: 'Get family-safe trending GIFs', authRequired: true },
  { method: 'GET', path: '/api/media/gifs/search', description: 'Search family-safe GIFs', authRequired: true },

  // Feature Flags
  { method: 'GET', path: '/api/flags', description: 'Get live launch feature flags', authRequired: false },
  { method: 'POST', path: '/api/flags/:key', description: 'Update feature flag', authRequired: true },

  // Transparency
  { method: 'GET', path: '/api/transparency', description: 'Get small-cell suppressed transparency statistics', authRequired: false },

  // Client Log Telemetry
  { method: 'POST', path: '/api/client-log', description: 'Ingest client error telemetry', authRequired: false },
  { method: 'GET', path: '/api/client-log', description: 'Admin view client error telemetry', authRequired: true },

  // Daily Prompt
  { method: 'GET', path: '/api/daily-prompt/today', description: 'Get active daily prompt question', authRequired: true },

  // Notifications & Preferences
  { method: 'GET', path: '/api/notifications', description: 'Get notifications list & unread count', authRequired: true },
  { method: 'POST', path: '/api/notifications/mark-read', description: 'Mark notifications as read', authRequired: true },
  { method: 'DELETE', path: '/api/notifications/:id', description: 'Delete single notification', authRequired: true },
  { method: 'GET', path: '/api/notifications/preferences', description: 'Get quiet hours and notification prefs', authRequired: true },
  { method: 'POST', path: '/api/notifications/rooms/:slug/read', description: 'Update room read marker pointer', authRequired: true },

  // Moderation & Safety Reports
  { method: 'POST', path: '/api/reports', description: 'Submit legacy report', authRequired: true },
  { method: 'POST', path: '/api/reports/undo/:id', description: 'Undo report within 10s window', authRequired: true },
  { method: 'POST', path: '/api/reports/unified', description: 'Submit unified report with snapshot', authRequired: true },
  { method: 'POST', path: '/api/reports/appeal', description: 'Submit appeal for removed content', authRequired: true },
  { method: 'POST', path: '/api/reports/grievance', description: 'Submit statutory legal grievance', authRequired: false },

  // Mod & Review Tools
  { method: 'GET', path: '/api/mod/review-queue', description: 'Moderator queue items', authRequired: true },
  { method: 'POST', path: '/api/mod/reports/:id/resolve', description: 'Resolve report item', authRequired: true },
  { method: 'POST', path: '/api/mod/confessions/:id/approve', description: 'Approve confession', authRequired: true },
  { method: 'POST', path: '/api/mod/confessions/:id/reject', description: 'Reject confession', authRequired: true },
  { method: 'POST', path: '/api/mod/action/target', description: 'Execute action on reported target content', authRequired: true },
  { method: 'POST', path: '/api/mod/action/user', description: 'Execute moderation action on user', authRequired: true },
  { method: 'GET', path: '/api/mod/users', description: 'Search and inspect user roster', authRequired: true },
  { method: 'POST', path: '/api/mod/users/:userId/mute', description: 'Mute user', authRequired: true },
  { method: 'POST', path: '/api/mod/users/:userId/ban', description: 'Ban user', authRequired: true },
  { method: 'GET', path: '/api/mod/protected-terms', description: 'List protected terms', authRequired: true },
  { method: 'POST', path: '/api/mod/protected-terms', description: 'Add protected term', authRequired: true },
  { method: 'DELETE', path: '/api/mod/protected-terms/:id', description: 'Delete protected term', authRequired: true },
  { method: 'GET', path: '/api/mod/audit-log', description: 'Audit log trail', authRequired: true },
  { method: 'GET', path: '/api/mod/stats', description: 'Campus moderation metrics', authRequired: true },

  // Admin Panel
  { method: 'GET', path: '/api/admin/overview', description: 'Admin overview metrics & health', authRequired: true },
  { method: 'GET', path: '/api/admin/stats', description: 'Admin platform analytics', authRequired: true },
  { method: 'GET', path: '/api/admin/first-year-requests', description: 'Admin first-year verification queue', authRequired: true },
  { method: 'POST', path: '/api/admin/first-year-requests/:id/approve', description: 'Approve first-year verification', authRequired: true },
  { method: 'POST', path: '/api/admin/first-year-requests/:id/reject', description: 'Reject first-year verification', authRequired: true },
  { method: 'GET', path: '/api/admin/rooms', description: 'Admin room management list', authRequired: true },
  { method: 'GET', path: '/api/admin/rooms/requests', description: 'Admin room requests queue', authRequired: true },
  { method: 'POST', path: '/api/admin/rooms/requests/:id/approve', description: 'Approve room request', authRequired: true },
  { method: 'POST', path: '/api/admin/rooms/requests/:id/reject', description: 'Reject room request', authRequired: true },
  { method: 'GET', path: '/api/admin/review-queue', description: 'Claim-locked review queue', authRequired: true },
  { method: 'POST', path: '/api/admin/review-queue/:id/claim', description: 'Claim item for 5 minutes', authRequired: true },
  { method: 'POST', path: '/api/admin/review-queue/:id/action', description: 'Take action on review queue item', authRequired: true },
  { method: 'POST', path: '/api/admin/action/lockdown', description: 'Toggle emergency lockdown switch', authRequired: true },
  { method: 'POST', path: '/api/admin/action/raid-mode', description: 'Toggle raid mode defense switch', authRequired: true },
];
