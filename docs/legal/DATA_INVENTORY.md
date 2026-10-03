# DATA INVENTORY & LOG RETENTION SPECIFICATION

This document outlines every data field stored in the PostgreSQL database, in-memory caches, server access logs, and runtime containers.

---

## 1. Database Entities & Personal Data Mapping

| Table | Column | Data Type | Purpose | Retention |
| :--- | :--- | :--- | :--- | :--- |
| `users` | `id` | `uuid` | Primary Key | Account lifespan |
| `users` | `email_hash` | `varchar(64)` | Salted HMAC-SHA256 digest of normalized email | Account lifespan |
| `users` | `handle` | `varchar(32)` | Random public pseudonym handle | Active until rerolled/changed |
| `users` | `avatar_config` | `jsonb` | BoringAvatars configuration | Account lifespan |
| `users` | `affiliation` | `enum` | Categorization (`student`, `faculty`, etc.) | Account lifespan |
| `users` | `verification_level`| `enum` | Verification mechanism (`college_email`, `invite_code`) | Account lifespan |
| `users` | `cohort_year` | `smallint` | Extracted enrollment year (e.g., `2024`) | Account lifespan |
| `users` | `branch_code` | `text` | Extracted academic department (e.g., `CS`) | Account lifespan |
| `users` | `show_cohort_tag`| `boolean` | User preference to show batch tag | Account lifespan |
| `users` | `terms_version` | `varchar(16)` | Accepted terms version | Account lifespan |
| `users` | `privacy_version`| `varchar(16)`| Accepted privacy version | Account lifespan |
| `users` | `rules_accepted_at`| `timestamp` | Acceptance timestamp | Account lifespan |
| `otp_codes` | `email_hash` | `varchar(64)` | Salted HMAC hash for verification code match | 10 minutes (purged) |
| `otp_codes` | `code_hash` | `varchar(64)` | HMAC digest of 6-digit numeric OTP | 10 minutes (purged) |
| `sessions` | `token_hash` | `varchar(64)` | Fast SHA-256 hash of random session token | 30-day sliding window |
| `confessions`| `body` | `text` | Unattributed student text (No author ID/IP stored)| Active |
| `messages` | `body` | `text` | Real-time chat message text | Active |
| `grievance_tickets` | `reply_email_hash` | `varchar(64)` | Salted HMAC hash for ticket tracking | Ticket resolution + 90 days |

---

## 2. Server Access Logs & Retention Policies

1. **Caddy Reverse Proxy Logs**:
   - Rotates daily.
   - Retained for maximum 90 days, then purged automatically.
2. **PostgreSQL Database Engine**:
   - Query logging disabled for general transactions.
   - Raw emails, passwords, and roll numbers are **NEVER logged**.
3. **Application Logs (Pino / Structured Logger)**:
   - Formatted in NDJSON with automatic redaction of `email`, `code`, `token`, and `otp` headers.
   - Client IPs are hashed before ephemeral rate-limiting checks and never appended to long-term database tables.
