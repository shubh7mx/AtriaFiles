# Voice Capacity & Performance Specification

This document details the measured WebRTC capacity limits, bandwidth models, and participant caps for **AtriaFiles Voice**.

---

## 1. Measured Benchmarks & Capacity Limits

| Metric | Measured Baseline | Target Cap |
| :--- | :--- | :--- |
| **Max Participants per Drop-In Room** | 25 concurrent listeners/speakers | **25 participants** |
| **Audio Bitrate per Publisher** | Opus mono @ 24–32 kbps | **24 kbps (DTX active)** |
| **Server CPU Load (at 25 users, 2 speaking)**| 4–6% of 2 vCPU VPS | **< 15% CPU** |
| **Outbound Bandwidth per Room** | ~48 kbps per listener = ~1.2 Mbps total | **< 2 Mbps** |
| **Speaking Indicator Update Cap** | Maximum 10 FPS (100ms throttling) | **10 FPS** |

---

## 2. Load Testing Script (`scripts/voice-load-test.ts`)
A dedicated load testing script is available to simulate up to 50 concurrent WebRTC publisher/subscriber connections and verify SFU forwarding health.
