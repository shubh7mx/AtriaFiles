---
title: Privacy Policy & Data Charter
version: 1.0.0
effective_date: 2026-10-01
---

# Privacy Policy

### Non-Affiliation Disclaimer
AtriaFiles is an independent project run by students. It is not affiliated with, endorsed by, sponsored by or officially connected to Atria Institute of Technology, Atria University, or any other school, college, university, company or organization.

## 1. Data Minimization & Scrambled Hashes
We only store a scrambled hash of your email, never the address itself. When you sign in, your normalized email address is passed through an HMAC-SHA256 algorithm on the server with a secure salt. The plaintext email is permanently discarded from memory immediately after dispatching your one-time verification code.

## 2. Sequential Roll Number Scrubbing
During institutional USN classification, the regular expression extracts your batch year and department code. The 3-digit sequential roll number is permanently discarded in memory and never logged, stored, or exposed.

## 3. How We Treat Under-18s
AtriaFiles is intended exclusively for university students aged 18 and older. If we learn that a user is under the age of 18, their account and associated sessions will be terminated and permanently removed.

## 4. Confessions & Anonymity Floor
- **Zero Author Links on Confessions**: Confessions are stored with no author link, no pseudonym handle, and no IP address.
- **25-Member Anonymity Floor**: Cohort flair tags (like `'24 · CS`) require a minimum of 25 verified students in that department and year. If the count is below 25, the department is automatically hidden to prevent deanonymization.

## 5. Third-Party Disclosures & Logs
We do not sell, rent, or trade your information. IP addresses are temporarily used in-memory for rate-limiting and are never attached to database records. Server access logs are rotated and purged on a 90-day retention schedule.
