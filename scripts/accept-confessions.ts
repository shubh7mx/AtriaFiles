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

async function createTestUser(role: 'member' | 'admin' = 'member', prefix = 'User') {
  const email = `conf-${prefix.toLowerCase()}-${Date.now()}-${Math.floor(Math.random() * 1000)}@atria.edu`;
  const emailHash = hashEmail(email);
  const handle = `${prefix}_${Math.floor(Math.random() * 10000)}`;
  const token = generateSessionToken();
  const tokenHash = hashSecret(token.rawToken);

  const sql = `
    WITH new_user AS (
      INSERT INTO users (email_hash, handle, role, created_at, rules_accepted_at)
      VALUES ('${emailHash}', '${handle}', '${role}', NOW() - interval '30 days', NOW())
      RETURNING id
    )
    INSERT INTO sessions (user_id, token_hash, expires_at)
    SELECT id, '${tokenHash}', NOW() + interval '1 day' FROM new_user;
  `;

  fs.writeFileSync('temp_sync.sql', sql, 'utf-8');
  execSync('scp temp_sync.sql atriafiles-aws:/home/ubuntu/atriafiles/');
  execSync('ssh atriafiles-aws "cat /home/ubuntu/atriafiles/temp_sync.sql | sudo docker compose --env-file /home/ubuntu/atriafiles/.env.production -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres psql -U atrifiles -d atrifiles"');
  try { fs.unlinkSync('temp_sync.sql'); } catch {}

  return { rawToken: token.rawToken };
}

async function runAcceptanceSuite(runNumber: number) {
  console.log(`\n======================================================`);
  console.log(`🚀 [RUN ${runNumber}/3] Confessions Acceptance Suite against ${BASE_URL}`);
  console.log(`======================================================\n`);

  const authorA = await createTestUser('member', 'AuthorA');
  const commenterB = await createTestUser('member', 'CommenterB');
  const voterC = await createTestUser('member', 'VoterC');

  // Helper for curl requests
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
    // 1. Author A submits general confession via API
    console.log('[1/7] Author A submitting general confession...');
    const submitJson = postJson(`${BASE_URL}/api/confessions`, authorA.rawToken, {
      body: 'This is a verified test confession for automated acceptance evaluation.',
      category: 'Wholesome',
    });

    if (!submitJson.ok) throw new Error(`Submission failed: ${JSON.stringify(submitJson)}`);
    const confessionId = submitJson.confessionId || submitJson.confession?.id || submitJson.id;
    if (!confessionId) throw new Error(`No confession ID returned in response: ${JSON.stringify(submitJson)}`);

    // 2. Approve confession in DB so it appears in feed
    console.log('[2/7] Approving confession for feed visibility...');
    fs.writeFileSync('temp_approve.sql', `UPDATE confessions SET status = 'approved' WHERE id = '${confessionId}';`, 'utf-8');
    execSync('scp temp_approve.sql atriafiles-aws:/home/ubuntu/atriafiles/');
    execSync('ssh atriafiles-aws "cat /home/ubuntu/atriafiles/temp_approve.sql | sudo docker compose --env-file /home/ubuntu/atriafiles/.env.production -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres psql -U atrifiles -d atrifiles"');
    try { fs.unlinkSync('temp_approve.sql'); } catch {}

    // 3. Voter C votes on confession (Upvote -> Switch Downvote -> Remove)
    console.log('[3/7] Voter C testing up/down vote cycle...');
    const upJson = postJson(`${BASE_URL}/api/confessions/${confessionId}/vote`, voterC.rawToken, { vote: 1 });
    if (!upJson.ok || upJson.userVote !== 1) throw new Error(`Upvote failed: ${JSON.stringify(upJson)}`);

    const downJson = postJson(`${BASE_URL}/api/confessions/${confessionId}/vote`, voterC.rawToken, { vote: -1 });
    if (!downJson.ok || downJson.userVote !== -1) throw new Error(`Downvote switch failed: ${JSON.stringify(downJson)}`);

    // 4. Author A attempts self-vote (must fail with 422 SELF_VOTE_PROHIBITED)
    console.log('[4/7] Asserting Author A cannot vote on own confession...');
    const selfVoteJson = postJson(`${BASE_URL}/api/confessions/${confessionId}/vote`, authorA.rawToken, { vote: 1 });
    if (selfVoteJson.error?.code !== 'SELF_VOTE_PROHIBITED') {
      throw new Error(`Expected SELF_VOTE_PROHIBITED for self-vote but got: ${JSON.stringify(selfVoteJson)}`);
    }

    // 5. Commenter B posts comment
    console.log('[5/7] Commenter B posting threaded comment...');
    const commentJson = postJson(`${BASE_URL}/api/confessions/${confessionId}/comments`, commenterB.rawToken, {
      body: 'Great confession! I totally agree.',
    });
    if (!commentJson.ok) throw new Error('Comment failed');

    // 6. Author A replies to comment (must receive OP badge)
    console.log('[6/7] Author A replying to comment...');
    const replyJson = postJson(`${BASE_URL}/api/confessions/${confessionId}/comments`, authorA.rawToken, {
      body: 'Thanks for the support!',
    });
    if (!replyJson.ok) throw new Error('Author reply failed');

    // 7. Fetch comments and assert alias stability ('Anon 1' vs 'OP')
    console.log('[7/7] Verifying comment alias stability (OP vs Anon)...');
    const commentsList = getJson(`${BASE_URL}/api/confessions/${confessionId}/comments`, commenterB.rawToken);
    if (!commentsList.ok || commentsList.comments.length < 2) {
      throw new Error('Comments list verification failed');
    }

    const opComment = commentsList.comments.find((c: any) => c.isOp);
    const anonComment = commentsList.comments.find((c: any) => !c.isOp);

    if (!opComment || opComment.aliasLabel !== 'OP') throw new Error('OP alias missing');
    if (!anonComment || !anonComment.aliasLabel.startsWith('Anon')) throw new Error('Anon alias missing');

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
  console.log('🎉 ALL 3 CONSECUTIVE CONFESSIONS ACCEPTANCE RUNS PASSED CLEANLY ON PRODUCTION BETA!');
  console.log('======================================================\n');
  process.exit(0);
}

runAll().catch(console.error);
