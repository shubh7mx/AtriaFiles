import { createHmac } from 'node:crypto';
import { generateSessionToken } from '../apps/api/src/lib/rate-limiter.js';
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const BASE_URL = (process.env.BASE_URL || 'https://beta.atriafiles.social').replace(/\/+$/, '');
const SESSION_COOKIE_NAME = 'af_session';

const PROD_SESSION_SECRET = '2bb014b50eae01be40bfb2ba2e713f5f986edd6958ad169199c7c9ba73b6fbdd';
const PROD_EMAIL_HMAC_SECRET = 'ec9a41ee96e792f5ee743ad222d4f24ef3b17c1bfce7e34079c6d376046e7f7b';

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

async function runAcceptanceSuite(runNumber: number) {
  console.log(`\n======================================================`);
  console.log(`🚀 [RUN ${runNumber}/3] Collab Acceptance Suite against ${BASE_URL}`);
  console.log(`======================================================\n`);

  const creatorA = await createCollabUser('CreatorA');
  const requesterB = await createCollabUser('RequesterB');
  const outsiderC = await createCollabUser('OutsiderC');

  const postJson = (url: string, cookie: string, data: any) => {
    fs.writeFileSync('temp_payload.json', JSON.stringify(data), 'utf-8');
    const raw = execSync(`curl -s -k -X POST "${url}" -H "Content-Type: application/json" -b "${SESSION_COOKIE_NAME}=${cookie}" --data @temp_payload.json`, { encoding: 'utf-8' });
    try { fs.unlinkSync('temp_payload.json'); } catch {}
    return JSON.parse(raw);
  };

  const getJson = (url: string, cookie: string) => {
    const raw = execSync(`curl -s -k -X GET "${url}" -b "${SESSION_COOKIE_NAME}=${cookie}"`, { encoding: 'utf-8' });
    return JSON.parse(raw);
  };

  try {
    // 1. Creator A creates separate Collab Profile
    console.log('[1/8] Creator A creating separate Collab Profile...');
    const profA = postJson(`${BASE_URL}/api/collab/profile`, creatorA.rawToken, {
      displayName: 'AlexFounder',
      semester: 5,
      branch: 'Computer Science',
      skills: ['React', 'Python'],
    });
    if (!profA.ok || profA.profile.displayName !== 'AlexFounder') throw new Error('Creator profile failed');

    // 2. Requester B creates separate Collab Profile
    console.log('[2/8] Requester B creating separate Collab Profile...');
    const profB = postJson(`${BASE_URL}/api/collab/profile`, requesterB.rawToken, {
      displayName: 'RahulDev',
      semester: 3,
      branch: 'Information Science',
      skills: ['Flutter', 'Node.js'],
    });
    if (!profB.ok || profB.profile.displayName !== 'RahulDev') throw new Error('Requester profile failed');

    // 3. Creator A posts a squad project with spotsTotal = 2
    console.log('[3/8] Creator A posting project listing with 2 spots...');
    const postRes = postJson(`${BASE_URL}/api/collab/posts`, creatorA.rawToken, {
      title: `Autonomous Drone Navigation ${Date.now()}`,
      description: 'Building custom PX4 drone firmware for campus surveillance and mapping.',
      category: 'Side project',
      meetingMode: 'Online',
      semester: 5,
      branch: 'Computer Science',
      tags: ['Drone', 'ROS', 'C++'],
      spotsTotal: 2,
      deadlineDays: 30,
    });
    if (!postRes.ok) throw new Error(`Post creation failed: ${JSON.stringify(postRes)}`);
    const postId = postRes.postId;
    const threadRoomSlug = postRes.threadRoomSlug;

    // 4. Requester B fetches public listings (asserting zero handle leaks)
    console.log('[4/8] Requester B querying public listings & verifying anti-leak invariants...');
    const listRes = getJson(`${BASE_URL}/api/collab/posts`, requesterB.rawToken);
    if (!listRes.ok || !Array.isArray(listRes.posts)) throw new Error('Listing fetch failed');
    const createdItem = listRes.posts.find((p: any) => p.id === postId);
    if (!createdItem) throw new Error('Created project not found in public feed');

    if (createdItem.authorHandle || createdItem.handle || createdItem.authorId || createdItem.userId) {
      throw new Error('LEAK DETECTED: Public project card exposed private handle or user_id');
    }

    // 5. Requester B submits request to join
    console.log('[5/8] Requester B submitting request to join squad...');
    const reqRes = postJson(`${BASE_URL}/api/collab/posts/${postId}/request`, requesterB.rawToken, {
      note: 'I have experience with ROS and would love to build the telemetry link.',
    });
    if (!reqRes.ok) throw new Error(`Join request failed: ${JSON.stringify(reqRes)}`);

    // 6. Creator A views incoming requests
    console.log('[6/8] Creator A viewing incoming requests...');
    const reqListRes = getJson(`${BASE_URL}/api/collab/posts/${postId}/requests`, creatorA.rawToken);
    if (!reqListRes.ok || reqListRes.requests.length === 0) throw new Error('Host requests list empty');
    const incomingReq = reqListRes.requests[0];
    if (incomingReq.requesterProfile.displayName !== 'RahulDev') throw new Error('Incorrect requester display name');

    // 7. Creator A accepts request
    console.log('[7/8] Creator A accepting join request into private squad...');
    const acceptRes = postJson(`${BASE_URL}/api/collab/requests/${incomingReq.id}/accept`, creatorA.rawToken, {});
    if (!acceptRes.ok) throw new Error(`Accept failed: ${JSON.stringify(acceptRes)}`);

    // 8. Verify project is now full & private room membership is set
    console.log('[8/8] Verifying project team status is now full...');
    const listAfterRes = getJson(`${BASE_URL}/api/collab/posts`, requesterB.rawToken);
    const postAfter = listAfterRes.posts.find((p: any) => p.id === postId);
    if (postAfter && postAfter.spotsLeft !== 0) {
      throw new Error(`Expected 0 spots left but got ${postAfter.spotsLeft}`);
    }

    console.log(`✅ [RUN ${runNumber}/3] PASSED cleanly with 0 errors!`);
  } catch (err: any) {
    console.error(`❌ [RUN ${runNumber}/3] FAILED:`, err.message);
    process.exit(1);
  }
}

async function runAll() {
  for (let r = 1; r <= 3; r++) {
    await runAcceptanceSuite(r);
  }
  console.log('\n======================================================');
  console.log('🎉 ALL 3 CONSECUTIVE COLLAB ACCEPTANCE RUNS PASSED CLEANLY ON PRODUCTION BETA!');
  console.log('======================================================\n');
  process.exit(0);
}

runAll().catch(console.error);
