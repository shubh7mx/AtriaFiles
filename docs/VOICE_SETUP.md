# Voice Foundation Setup & Infrastructure Guide

This guide details the self-hosted WebRTC architecture, LiveKit SFU configuration, firewall ports, Caddy reverse proxy rules, and DNS routing for **AtriaFiles Voice**.

---

## 1. Environment Variables

| Variable | Purpose | Default / Example |
| :--- | :--- | :--- |
| `VOICE_ENABLED` | Feature flag for voice rooms | `true` |
| `LIVEKIT_URL` | LiveKit Signaling URL (WS / WSS) | `ws://localhost:7880` / `wss://voice.atriafiles.social` |
| `LIVEKIT_API_KEY` | Server-to-server API key | `devkey` |
| `LIVEKIT_API_SECRET`| Server-to-server API secret | `secretdevkey12345678901234567890` |
| `LIVEKIT_TURN_DOMAIN`| TURN domain for NAT traversal | `turn.atriafiles.social` |

---

## 2. Network Ports & Firewall (UFW)

Open the following ports on the hosting server:

```bash
# Signaling & Health (Proxied via Caddy on port 443 / 7880)
sudo ufw allow 7880/tcp comment "LiveKit HTTP/WS Signaling"

# WebRTC TCP Fallback
sudo ufw allow 7881/tcp comment "LiveKit WebRTC TCP"

# WebRTC UDP Media Stream
sudo ufw allow 50000:50100/udp comment "LiveKit WebRTC Media Range"

# TURN over TLS
sudo ufw allow 5349/tcp comment "LiveKit TURN TLS"
sudo ufw allow 3478/udp comment "LiveKit TURN UDP"
```

---

## 3. Caddy Reverse Proxy & Cloudflare DNS Notice

### Caddy Reverse Proxy Configuration (`/etc/caddy/Caddyfile`)
```caddy
voice.atriafiles.social {
    reverse_proxy localhost:7880
}
```

### ⚠️ Cloudflare Media Routing Invariant (Critical)
Cloudflare's HTTP/CDN proxy **does not carry WebRTC UDP media streams**. Therefore:
- The signaling subdomain (`voice.atriafiles.social`) may be proxied through Caddy.
- The media and TURN hostnames (`turn.atriafiles.social` / direct media endpoint) **MUST BE CONFIGURED AS DNS-ONLY (GREY CLOUD) in Cloudflare**.
- **Honest Privacy Disclosure**: Setting media hostnames to DNS-only exposes the host VPS IP address to participating voice clients during WebRTC peer negotiation. This disclosure is documented in `docs/legal/privacy.md` and `docs/legal/DATA_INVENTORY.md`.

---

## 4. LiveKit Cloud Alternative
To use managed LiveKit Cloud without hosting Docker containers, simply update `.env`:
```env
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=your_cloud_api_key
LIVEKIT_API_SECRET=your_cloud_api_secret
```
No codebase changes required.
