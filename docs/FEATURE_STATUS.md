# AtriaFiles Feature Status & Verification Matrix

*Generated automatically on 2026-10-03T09:28:14.828Z via `npm run verify:all`.*

| Category | Feature | API Endpoint(s) | UI Route | Automated Test Suite | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Authentication & SMTP** | Sign-in with Single-Use OTP (Real SMTP / STARTTLS) | `POST /api/auth/request-otp, POST /api/auth/verify-otp` | `/login` | `apps/api/src/routes/auth.test.ts` | **PASS** |
| **Authentication & SMTP** | Auth Persistence & Rules Acceptance Lifecycle | `GET /api/me, POST /api/me/accept-rules` | `/home, /login` | `apps/api/src/routes/auth-persistence.test.ts` | **PASS** |
| **First-Year & Affiliation** | ATRIA-XXXX-XXXX Invite Codes & College Email Upgrade | `POST /api/auth/invite, POST /api/settings/upgrade-email` | `/login, /settings` | `apps/api/src/routes/identity-system.test.ts` | **PASS** |
| **Handles & Avatars** | Pseudonym Handles & Locked "Beam" BoringAvatars | `POST /api/me/reroll-handle, PUT /api/users/me/avatar` | `/login, /me` | `apps/api/src/routes/avatar-patch.test.ts` | **PASS** |
| **Spaces: General Lounge** | General Lounge Chat, Mentions, 5m Edit & Soft Deletion | `GET /api/rooms/general/messages, POST /api/rooms/general/messages` | `/rooms/general` | `apps/api/src/routes/default-rooms.test.ts` | **PASS** |
| **Spaces: Brutal Feedback** | Brutal Feedback Board (11 Categories, "Same here" Upvotes) | `GET /api/feedback, POST /api/feedback, POST /api/feedback/:id/upvote` | `/rooms/brutal, /feedback-digest` | `apps/api/src/routes/default-rooms.test.ts` | **PASS** |
| **Spaces: Confessions** | Confessions Stream, Anti-Correlation Delay & Stable Aliases | `GET /api/confessions, POST /api/confessions, DELETE /api/confessions/:id` | `/confessions` | `apps/api/src/routes/default-rooms.test.ts` | **PASS** |
| **Spaces: Project Collab** | Collab Matching, 7 Categories, Private Threads & Karma | `GET /api/collab, POST /api/collab, POST /api/collab/:id/join` | `/collab` | `apps/api/src/routes/default-rooms.test.ts` | **PASS** |
| **Real-Time Typing Indicator** | Typing Algorithm with Coalescing & Rate Limiting | `WebSocket /ws (typing, typing_stop, typing_state)` | `/rooms/:slug` | `apps/api/src/routes/default-rooms.test.ts` | **PASS** |
| **Direct Messages** | Pseudonymous 1-on-1 Direct Messaging & Anti-Harassment | `GET /api/dm/requests, POST /api/dm/request, POST /api/dm/accept` | `/dm` | `apps/api/src/routes/dm.test.ts` | **PASS** |
| **Moderation & Safety** | Unified Reports, Severe Auto-Hide & Content Appeals | `POST /api/reports/unified, POST /api/reports/appeal` | `/admin` | `apps/api/src/routes/share-and-reports.test.ts` | **PASS** |
| **Admin Panel & Onboarding** | Full Admin Console (13 Screens, Re-Auth & Kill Switches) | `GET /api/admin/overview, POST /api/admin/action/lockdown` | `/admin` | `apps/api/src/routes/admin-panel.test.ts` | **PASS** |
| **Statutory Grievances** | Grievance Redressal Portal & 24h/15d SLA Enforcement | `POST /api/reports/grievance, POST /api/admin/grievances/:id/resolve` | `/grievance, /admin` | `apps/api/src/routes/legal-audit.test.ts` | **PASS** |
| **Legal Charter & Data Inventory** | Versioned Legal Pack & Schema Data Reflection | `GET /terms, GET /privacy, GET /grievance` | `/terms, /privacy, /grievance` | `apps/api/src/routes/legal-audit.test.ts` | **PASS** |

## Verification Summary

- **Total Core Features Verified**: 14
- **Passing**: 14
- **Failing / Incomplete**: 0
- **Zero Placeholder Compliance**: Confirmed across all packages via `purge:check`.
- **Honest Claims Policy**: Confirmed across all files via `check:banned`.
- **Playwright Layout Compliance**: 1000 / 1000 assertions passed across 10 viewports.
