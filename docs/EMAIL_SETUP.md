# Email & SMTP Setup Guide

This guide describes the email infrastructure, SPF/DKIM/DMARC records, deliverability testing, and privacy invariants for **AtriaFiles**.

---

## 1. SMTP Environment Configuration

Email is dispatched directly via a pooled SMTP connection. Credentials and options are configured exclusively through environment variables:

| Variable | Description | Example |
| :--- | :--- | :--- |
| `SMTP_HOST` | Hostname of SMTP mail server | `smtp.gmail.com` / `smtp.resend.com` |
| `SMTP_PORT` | Port number | `587` (STARTTLS) or `465` (SSL/TLS) |
| `SMTP_SECURE` | Boolean for SSL (`true` on 465, `false` on 587) | `false` |
| `SMTP_USER` | SMTP username / sender account | `vlkndotin@gmail.com` |
| `SMTP_PASS` | SMTP secret password / App password | `[App Password]` |
| `SMTP_FROM` | RFC 5322 From header (domain we own) | `"AtriaFiles" <no-reply@atriafiles.social>` |
| `SMTP_REPLY_TO`| Optional reply address | `support@atriafiles.social` |

---

## 2. Privacy & Data Invariants (Strict)

1. **Zero Email Persistence**: User email addresses are **never stored** in database tables, job queues, access logs, or error trackers.
2. **Scrambled Hash Mapping**: During login, normalized emails are immediately converted to a salted HMAC-SHA256 digest (`email_hash`) and discarded in memory.
3. **In-Memory Dispatch & Retries**: Mail is dispatched directly from API workers. On transient socket failures, up to 3 retries (1s, 3s, 10s backoff) are performed in memory before returning a generic error.
4. **Redacted Error Traces**: All email addresses are masked (`***@***`) in application logs and error outputs.
5. **Grievance Contact Email Exception**: The contact email submitted on statutory grievance forms is recorded strictly on the grievance ticket to deliver legally mandated resolution notices and is purged 90 days following ticket resolution.

---

## 3. SPF, DKIM, and DMARC Records

To ensure delivery into student and faculty college inboxes (`@atria.edu`, `@atria.edu.in`) and major providers (Gmail, Outlook), publish the following DNS records on your domain (e.g., `atriafiles.social`):

### SPF (TXT Record)
```dns
v=spf1 include:_spf.google.com ~all
```

### DKIM (TXT Record on selector subdomain)
```dns
google._domainkey.atriafiles.social. TXT "v=DKIM1; k=rsa; p=YOUR_PUBLIC_KEY_HERE"
```

### DMARC (TXT Record on `_dmarc.atriafiles.social`)
```dns
v=DMARC1; p=quarantine; rua=mailto:dmarc-reports@atriafiles.social; pct=100; sp=quarantine
```

---

## 4. Deliverability Checklist

1. **Verify Startup Connection**: Ensure server logs show `✅ [mailer] SMTP transport verified and ready`.
2. **Test College Inboxes**: Confirm receipt of single-use 6-digit codes on `@atria.edu` and `@atria.edu.in` accounts.
3. **Check Spam Folders**: If mail lands in Spam/Junk:
   - Check SPF/DKIM validation headers in email raw source (`Authentication-Results: spf=pass, dkim=pass`).
   - Confirm sender IP is not on global RBLs.
   - Verify `SMTP_FROM` matches the authenticated sending domain.
