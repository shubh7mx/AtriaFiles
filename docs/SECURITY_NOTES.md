# Security Architecture & Technical Controls Note

This document clarifies the distinction between advisory metadata and authoritative technical security controls.

---

## 1. Advisory Signals (Not Security Boundaries)
The following files and headers provide guidance to ethical crawlers and research tools, but do not provide authoritative technical enforcement:
- `robots.txt`
- `security.txt`
- `llms.txt`
- HTML meta tags (`noindex`, `nofollow`)

---

## 2. Authoritative Security Controls (Enforced at Runtime)
True protection and student anonymity are guaranteed by:
1. **Server-Side Authentication & Session Tokens**: Signed cookies with 30-day sliding expiry and strict HTTP-only flags.
2. **Salted HMAC Email Digest**: Real student email addresses are **never stored** in database tables or logs.
3. **Roll Number Scrubbing**: Sequential USN digits are permanently discarded in memory upon classification.
4. **Rate Limiting & Request Throttling**: Strict IP and email hash limits preventing brute-force and enumeration.
5. **Caddy Edge Proxy Headers**:
   - `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet` on all API and authenticated routes.
   - `Cache-Control: no-store` on private endpoints.
   - Stripped `Server` and `X-Powered-By` headers.
