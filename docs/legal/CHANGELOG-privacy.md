# Privacy & Anonymity Changelog

All changes to secret-key hashing, data minimization rules, or user privacy boundaries are logged here.

---

### [2026-10-03] - Trust Layer Release (v1.2.0)
- **Added**: Argon2id memory-hard stretching prior to HMAC-SHA256 email hashing for high dictionary brute-force resistance.
- **Added**: Top-bar **Privacy Shield** indicator showing current profile visibility and personalized safety tips.
- **Added**: Interactive **Privacy Center** (`/privacy-center`) and public **Transparency Report** (`/transparency`).
- **Added**: Auditable deployment verification page (`/verify`).
- **Added**: **Quick Hide** panic switch (double-tap Escape / triple-tap logo to swap into decoy Notes document).
- **Added**: Small-cell suppression ($<10$) on all administrative metrics to prevent small-cohort re-identification.
- **Fixed**: Confirmed zero student roll numbers stored in database or application logs.
