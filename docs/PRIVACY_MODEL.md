# AtriaFiles Privacy Architecture & Threat Model

This document specifies the threat model, secret-key hashing mechanisms, and data minimization invariants for **AtriaFiles**.

---

## 1. Threat Model & USN Guessability
- **College USN Search Space**: Student roll numbers at Atria Institute follow structured sequential formats (e.g., `1AT24CS001` through `1AT24CS180`).
- **Defense Architecture**: Because the sequential search space is computationally small (~$10^4$ candidates per department), raw hashing (SHA-256) is vulnerable to dictionary enumeration.
- **Argon2id + Keyed HMAC Protection**:
  1. Emails are stretched via **Argon2id** (`memoryCost: 19MB`, `timeCost: 2`, `parallelism: 1`) with an application salt.
  2. The output is hashed with a 256-bit secret key via **HMAC-SHA256** (`EMAIL_HMAC_SECRET`).
  3. Plaintext email addresses and sequential roll number digits are permanently wiped from RAM immediately following authentication.

---

## 2. Invariant Checklist
- [x] Zero raw student email addresses in PostgreSQL storage.
- [x] Zero sequential roll number digits logged or stored.
- [x] Unrecorded, ephemeral WebRTC audio channels.
- [x] Small-cell suppression ($<10$) on all administrative metrics.
- [x] Self-serve instant account and data deletion.
