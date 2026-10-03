# Security Incident Response Plan & Protocol

---

## 1. Phase 1: Detection & Triage
- Identify anomalous activity (unusual authentication spikes, potential token compromise, database alert).
- Assess severity level and determine affected services.

## 2. Phase 2: Containment & Eradication
- If an emergency breach is detected:
  1. Trigger Platform Emergency Lockdown via Admin Panel (`POST /api/admin/action/lockdown`).
  2. Revoke all active session tokens (`POST /api/settings/sessions/revoke-all`).
  3. Rotate `SESSION_SECRET` and restart API services.

## 3. Phase 3: Recovery & Verification
- Restore clean state from age-encrypted backups if necessary.
- Verify security invariants with `npm run guard`.

## 4. Phase 4: Legal & Statutory Notification
<!-- FOR LAWYER REVIEW: Statutory disclosure timelines under applicable IT Act / DPDP regulations -->
- Notify affected users and regulatory authorities within timelines required by applicable law.
