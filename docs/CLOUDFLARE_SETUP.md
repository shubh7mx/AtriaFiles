# Cloudflare Edge WAF & Proxy Architecture

This guide specifies the Cloudflare configuration required for **AtriaFiles**.

---

## 1. Web Domain Proxy (Orange Cloud)
- Proxy status: **Proxied (Orange Cloud)** on apex and web subdomains (`atriafiles.social`, `www.atriafiles.social`).
- SSL/TLS Mode: **Full (Strict)** with origin certificates.
- Always Use HTTPS: **Enabled**
- Minimum TLS Version: **TLS 1.2**
- HTTP/3 (with QUIC): **Enabled**
- Bot Fight Mode: **Enabled**
- Block AI Scrapers and Crawlers: **Enabled** in Cloudflare Security Settings.

---

## 2. Voice WebRTC Media Hostname (DNS-Only / Grey Cloud)
- **Hostname**: `turn.atriafiles.social` / `media.atriafiles.social`
- **Proxy Status**: **DNS-Only (Grey Cloud)**
- **Reason**: Cloudflare's HTTP/CDN proxy does not proxy UDP WebRTC media packets. Direct UDP/TCP routing is required for LiveKit audio streaming.
