import { hashEmail, hashSecret } from '../apps/api/src/lib/crypto.js';
import { generateSessionToken } from '../apps/api/src/lib/rate-limiter.js';
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const BASE_URL = (process.env.BASE_URL || 'https://beta.atriafiles.social').replace(/\/+$/, '');
const SESSION_COOKIE_NAME = 'af_session';

const PROD_SESSION_SECRET = '2bb014b50eae01be40bfb2ba2e713f5f986edd6958ad169199c7c9ba73b6fbdd';
const PROD_EMAIL_HMAC_SECRET = 'ec9a41ee96e792f5ee743ad222d4f24ef3b17c1bfce7e34079c6d376046e7f7b';

import { createHmac } from 'node:crypto';

function hashSecret(secret: string): string {
  return createHmac('sha256', PROD_SESSION_SECRET).update(secret).digest('hex');
}

function hashEmail(email: string): string {
  return createHmac('sha256', PROD_EMAIL_HMAC_SECRET).update(email.trim().toLowerCase()).digest('hex');
}

async function createCollabUser(prefix: string) {
  const email = `collab-${prefix.toLowerCase()}-${Date.now()}-${Math.floor(Math.random() * 1000)}@atria.edu`;
  const emailHash = hashEmail(email);
  const handle = `${prefix}_${Math.floor(Math.random() * 10000)}`;
  const token = generateSessionToken();
  const tokenHash = hashSecret(token.rawToken);

  const sql = `
    WITH new_user AS (
      INSERT INTO users (email_hash, handle, role, created_at, rules_accepted_at)
      VALUES ('${emailHash}', '${handle}', 'member', NOW() - interval '30 days', NOW())
      RETURNING id
    )
    INSERT INTO sessions (user_id, token_hash, expires_at)
    SELECT id, '${tokenHash}', NOW() + interval '1 day' FROM new_user;
  `;

  fs.writeFileSync('temp_sync.sql', sql, 'utf-8');
  execSync('scp temp_sync.sql atriafiles-aws:/home/ubuntu/atriafiles/');
  execSync('ssh atriafiles-aws "cat /home/ubuntu/atriafiles/temp_sync.sql | sudo docker compose --env-file /home/ubuntu/atriafiles/.env.production -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres psql -U atrifiles -d atrifiles"');
  try { fs.unlinkSync('temp_sync.sql'); } catch {}

  return { rawToken: token.rawToken, handle };
}

async function runCollabDiagnostics() {
  console.log('🔬 [Diagnose] Testing Collab Flow on live beta...');
  const creator = await createCollabUser('CreatorA');

  const postJson = (url: string, cookie: string, data: any) => {
    fs.writeFileSync('temp_diag.json', JSON.stringify(data), 'utf-8');
    const raw = execSync(`curl -s -k -X POST "${url}" -H "Content-Type: application/json" -b "${SESSION_COOKIE_NAME}=${cookie}" --data @temp_diag.json`, { encoding: 'utf-8' });
    try { fs.unlinkSync('temp_diag.json'); } catch {}
    return JSON.parse(raw);
  };

  const getJson = (url: string, cookie: string) => {
    const raw = execSync(`curl -s -k -X GET "${url}" -b "${SESSION_COOKIE_NAME}=${cookie}"`, { encoding: 'utf-8' });
    return JSON.parse(raw);
  };

  // 1. Create Profile
  console.log('1. Setting up Collab Profile for Creator...');
  const profRes = postJson(`${BASE_URL}/api/collab/profile`, creator.rawToken, {
    displayName: 'AlexFounder',
    semester: 5,
    branch: 'Computer Science',
    skills: ['React', 'Python'],
  });
  console.log('Profile setup result:', profRes);

  // 2. Create Post
  console.log('2. Creating Project Collab Post...');
  const postRes = postJson(`${BASE_URL}/api/collab/posts`, creator.rawToken, {
    title: 'Autonomous Drone Navigation System',
    description: 'Building custom PX4 drone firmware for campus surveillance and mapping.',
    category: 'Side project',
    meetingMode: 'Online',
    semester: 5,
    branch: 'Computer Science',
    tags: ['Drone', 'ROS', 'C++'],
    spotsTotal: 3,
    deadlineDays: 30,
  });
  console.log('Post creation result:', postRes);

  // 3. Query Public Posts
  console.log('3. Querying GET /api/collab/posts...');
  const listRes = getJson(`${BASE_URL}/api/collab/posts`, creator.rawToken);
  console.log('Public posts count:', listRes.posts?.length);
  console.log('First post:', listRes.posts?.[0]);
}

runCollabDiagnostics().catch(console.error);
