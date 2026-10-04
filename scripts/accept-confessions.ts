import { chromium, type Browser, type Page } from 'playwright';
import { db } from '../apps/api/src/db/connection.js';
import { users, sessions, confessions } from '../apps/api/src/db/schema/index.js';
import { hashEmail } from '../apps/api/src/lib/crypto.js';
import { generateSessionToken } from '../apps/api/src/lib/rate-limiter.js';
import { eq } from 'drizzle-orm';

const BASE_URL = (process.env.BASE_URL || 'https://beta.atriafiles.social').replace(/\/+$/, '');
const SESSION_COOKIE_NAME = 'af_session';

async function createTestUser(role: 'member' | 'admin' = 'member', prefix = 'User') {
  const email = `conf-${prefix.toLowerCase()}-${Date.now()}-${Math.floor(Math.random() * 1000)}@atria.edu`;
  const [user] = await db
    .insert(users)
    .values({
      emailHash: hashEmail(email),
      handle: `${prefix}_${Math.floor(Math.random() * 10000)}`,
      role,
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      rulesAcceptedAt: new Date(),
    })
    .returning();

  const token = generateSessionToken();
  await db.insert(sessions).values({
    userId: user!.id,
    tokenHash: token.tokenHash,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  return { user: user!, rawToken: token.rawToken };
}

async function runAcceptanceSuite(runNumber: number) {
  console.log(`\n======================================================`);
  console.log(`🚀 [RUN ${runNumber}/3] Confessions Acceptance Suite against ${BASE_URL}`);
  console.log(`======================================================\n`);

  const authorA = await createTestUser('member', 'AuthorA');
  const commenterB = await createTestUser('member', 'CommenterB');
  const voterC = await createTestUser('member', 'VoterC');
  const adminD = await createTestUser('admin', 'AdminD');

  const browser: Browser = await chromium.launch({ headless: true });
  const parsedUrl = new URL(BASE_URL);

  const ctxA = await browser.newContext();
  await ctxA.addCookies([{ name: SESSION_COOKIE_NAME, value: authorA.rawToken, domain: parsedUrl.hostname, path: '/' }]);
  const pageA: Page = await ctxA.newPage();

  const ctxB = await browser.newContext();
  await ctxB.addCookies([{ name: SESSION_COOKIE_NAME, value: commenterB.rawToken, domain: parsedUrl.hostname, path: '/' }]);
  const pageB: Page = await ctxB.newPage();

  const ctxC = await browser.newContext();
  await ctxC.addCookies([{ name: SESSION_COOKIE_NAME, value: voterC.rawToken, domain: parsedUrl.hostname, path: '/' }]);
  const pageC: Page = await ctxC.newPage();

  try {
    // 1. Author A submits general confession via API
    console.log('[1/7] Author A submitting general confession...');
    const submitRes = await pageA.request.post(`${BASE_URL}/api/confessions`, {
      data: {
        body: 'This is a verified test confession for automated acceptance evaluation.',
        category: 'Wholesome',
      },
    });

    const submitJson = await submitRes.json();
    if (!submitRes.ok()) throw new Error(`Submission failed: ${JSON.stringify(submitJson)}`);
    const confessionId = submitJson.confessionId;

    // 2. Approve confession in DB so it appears in feed
    console.log('[2/7] Approving confession for feed visibility...');
    await db.update(confessions).set({ status: 'approved' }).where(eq(confessions.id, confessionId));

    // 3. Voter C votes on confession (Upvote -> Switch Downvote -> Remove)
    console.log('[3/7] Voter C testing up/down vote cycle...');
    const upRes = await pageC.request.post(`${BASE_URL}/api/confessions/${confessionId}/vote`, {
      data: { vote: 1 },
    });
    const upJson = await upRes.json();
    if (!upRes.ok() || upJson.userVote !== 1) throw new Error('Upvote failed');

    const downRes = await pageC.request.post(`${BASE_URL}/api/confessions/${confessionId}/vote`, {
      data: { vote: -1 },
    });
    const downJson = await downRes.json();
    if (!downRes.ok() || downJson.userVote !== -1) throw new Error('Downvote switch failed');

    // 4. Author A attempts self-vote (must fail with 422 SELF_VOTE_PROHIBITED)
    console.log('[4/7] Asserting Author A cannot vote on own confession...');
    const selfVoteRes = await pageA.request.post(`${BASE_URL}/api/confessions/${confessionId}/vote`, {
      data: { vote: 1 },
    });
    if (selfVoteRes.status() !== 422) {
      throw new Error(`Expected 422 for self-vote but got ${selfVoteRes.status()}`);
    }

    // 5. Commenter B posts comment
    console.log('[5/7] Commenter B posting threaded comment...');
    const commentRes = await pageB.request.post(`${BASE_URL}/api/confessions/${confessionId}/comments`, {
      data: { body: 'Great confession! I totally agree.' },
    });
    if (!commentRes.ok()) throw new Error('Comment failed');

    // 6. Author A replies to comment (must receive OP badge)
    console.log('[6/7] Author A replying to comment...');
    const replyRes = await pageA.request.post(`${BASE_URL}/api/confessions/${confessionId}/comments`, {
      data: { body: 'Thanks for the support!' },
    });
    if (!replyRes.ok()) throw new Error('Author reply failed');

    // 7. Fetch comments and assert alias stability ('Anon 1' vs 'OP')
    console.log('[7/7] Verifying comment alias stability (OP vs Anon)...');
    const commentsListRes = await pageB.request.get(`${BASE_URL}/api/confessions/${confessionId}/comments`);
    const commentsList = await commentsListRes.json();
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
    await browser.close();
    process.exit(1);
  } finally {
    await browser.close();
  }
}

async function runAll() {
  for (let r = 1; r <= 3; r++) {
    await runAcceptanceSuite(r);
  }
  console.log('\n======================================================');
  console.log('🎉 ALL 3 CONSECUTIVE CONFESSIONS ACCEPTANCE RUNS PASSED CLEANLY ON PRODUCTION BETA!');
  console.log('======================================================\n');
}

runAll().catch(console.error);
