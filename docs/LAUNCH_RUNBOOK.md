# AtriaFiles Production Launch Runbook & Operational Procedures

This runbook outlines operational procedures, monitoring thresholds, and emergency escalation paths for the **Monday Launch**.

---

## 1. Feature Flag Launch Configuration
Flags are live-configurable in `/admin/launch` or via database table `settings`:

| Flag | Launch State | Purpose |
| :--- | :--- | :--- |
| `signups_enabled` | **ON** | Allows verified @atria.edu OTP onboarding |
| `gifs_enabled` | **ON** | Family-safe animated GIF picker |
| `voice_enabled` | **OFF** | WebRTC LiveKit audio channels (staged post-launch) |
| `stages_enabled` | **OFF** | Scheduled campus audio stages |
| `messages_enabled` | **OFF** | 1-on-1 private direct messaging |
| `email_notifications_enabled` | **OFF** | Email notifications dispatch |
| `share_cards_enabled` | **OFF** | Social story preview cards |
| `indexing_enabled` | **OFF** | Search engine indexing |

---

## 2. Emergency Lockdown Procedure
If malicious content or a platform exploit is detected:
1. Navigate to `/admin` and click **Emergency Lockdown**.
2. Or execute via terminal on the server:
   ```bash
   ssh atriafiles-aws "cd /home/ubuntu/atriafiles && sudo docker compose --env-file .env.production -f docker-compose.prod.yml exec -T api node -e 'require(\"./apps/api/dist/db/feature-flags.js\").updateLaunchFeatureFlag(\"signups_enabled\", false)'"
   ```

---

## 3. Deployment Rollback
If a faulty deployment occurs, instant rollback is available without data loss:
```bash
ssh atriafiles-aws "cd /home/ubuntu/atriafiles && ./scripts/deploy.sh --rollback"
```
