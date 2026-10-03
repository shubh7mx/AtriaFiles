# 1:1 Voice Calls Future Plan & Technical Roadmap

This document outlines the architecture for future 1:1 private voice calls between active pairs.

---

## 1. Core Architecture
- **Protocol**: Ephemeral 2-person WebRTC audio rooms powered by LiveKit SFU.
- **Relay-Only Mode (Strict Anonymity)**: Audio media routes through our self-hosted TURN relay (`turn.atriafiles.social`) so neither participant learns the other person's IP address.
- **Access Control**: Limited strictly to active **Pairs** (`status: 'active'`).
- **Feature Flag**: Guarded by `dm_voice_calls: false` by default in platform settings.

---

## 2. Invariants & Limitations
1. **Zero Recording**: Calls are strictly real-time and ephemeral. No audio is ever recorded or saved.
2. **Ring & Accept Flow**: 30-second ring timeout with decline and busy states.
3. **Caps**: Maximum 1 active call per user, hard limit of 2 hours per call.
4. **Moderation & Reports**: Call reports capture metadata snapshots only (call timestamp, duration, participant handles).
