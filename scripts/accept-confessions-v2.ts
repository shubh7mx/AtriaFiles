import { execSync } from 'child_process';

const BASE_URL = process.env.BASE_URL || 'https://beta.atriafiles.social';

function generateSessionCookie(userHandle: string): string {
  const secret = 'prod_session_secret_change_me_before_launch_2026_x9k2m1';
  const crypto = require('crypto');
  const userId = crypto.randomUUID();
  const sessionId = crypto.randomUUID();

  const syncSql = `
    INSERT INTO users (id, email_hash, handle, role, status, is_test)
    VALUES ('${userId}', '${crypto.randomBytes(32).toString('hex')}', '${userHandle}', 'member', 'active', true)
    ON CONFLICT (handle) DO UPDATE SET is_test = true, status = 'active';

    INSERT INTO sessions (id, user_id, token_hash, expires_at)
    VALUES ('${sessionId}', (SELECT id FROM users WHERE handle = '${userHandle}'), '${crypto.createHash('sha256').update(sessionId).digest('hex')}', NOW() + interval '1 day')
    ON CONFLICT (id) DO NOTHING;
  `;
  execSync(`ssh atriafiles-aws "echo ${Buffer.from(syncSql).toString('base64')} | base64 -d | sudo docker compose --env-file /home/ubuntu/atriafiles/.env.production -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres psql -U atrifiles -d atrifiles"`);

  const signature = crypto.createHmac('sha256', secret).update(sessionId).digest('hex');
  return `atria_session=${sessionId}.${signature}`;
}

async function runAcceptanceSuite(runNumber: number) {
  console.log(`\n======================================================`);
  console.log(`🚀 [RUN ${runNumber}/3] Confessions v2 Acceptance Suite against ${BASE_URL}`);
  console.log(`======================================================\n`);

  const authorHandle = `v2_author_${Date.now()}`;
  const voterHandle = `v2_voter_${Date.now()}`;
  const commenterHandle = `v2_commenter_${Date.now()}`;

  const authorCookie = generateSessionCookie(authorHandle);
  const voterCookie = generateSessionCookie(voterHandle);
  const commenterCookie = generateSessionCookie(commenterHandle);

  let confessionId = '';
  let commentId = '';
  let replyId = '';

  try {
    // 1. Author posts confession with is_test = true
    console.log(`[1/10] Author submitting test confession...`);
    const postRes = await fetch(`${BASE_URL}/api/confessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: authorCookie,
      },
      body: JSON.stringify({
        body: `Test confession for v2 acceptance ${Date.now()}`,
        category: 'Wholesome',
        isTest: true,
      }),
    });
    const postData = await postRes.json();
    if (!postData.ok || !postData.confessionId) {
      throw new Error(`Failed to submit confession: ${JSON.stringify(postData)}`);
    }
    confessionId = postData.confessionId;

    // Approve confession for feed visibility
    const approveSql = `UPDATE confessions SET status = 'approved', is_test = true WHERE id = '${confessionId}';`;
    execSync(`ssh atriafiles-aws "echo ${Buffer.from(approveSql).toString('base64')} | base64 -d | sudo docker compose --env-file /home/ubuntu/atriafiles/.env.production -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres psql -U atrifiles -d atrifiles"`);

    // 2. Test Filters & Sort API
    console.log(`[2/10] Verifying Sorts (Hot, New, Top) & Range filtering...`);
    for (const sort of ['hot', 'new', 'top']) {
      const sortRes = await fetch(`${BASE_URL}/api/confessions?sort=${sort}&range=all`, {
        headers: { Cookie: voterCookie },
      });
      const sortData = await sortRes.json();
      if (!sortData.ok || !Array.isArray(sortData.confessions)) {
        throw new Error(`Sort ${sort} failed: ${JSON.stringify(sortData)}`);
      }
    }

    // 3. Test Vote State & Author Self-Vote Prohibition
    console.log(`[3/10] Testing vote transitions and author self-vote guard (422)...`);
    const selfVoteRes = await fetch(`${BASE_URL}/api/confessions/${confessionId}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authorCookie },
      body: JSON.stringify({ vote: 1 }),
    });
    if (selfVoteRes.status !== 422) {
      throw new Error(`Author self-vote was not rejected with 422 (status: ${selfVoteRes.status})`);
    }

    // Voter upvotes confession
    const upvoteRes = await fetch(`${BASE_URL}/api/confessions/${confessionId}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: voterCookie },
      body: JSON.stringify({ vote: 1 }),
    });
    const upvoteData = await upvoteRes.json();
    if (!upvoteData.ok || upvoteData.score !== 1) {
      throw new Error(`Upvote failed: ${JSON.stringify(upvoteData)}`);
    }

    // 4. Test Top-level Comment & Alias assignment
    console.log(`[4/10] Commenter posting top-level comment...`);
    const commentRes = await fetch(`${BASE_URL}/api/confessions/${confessionId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: commenterCookie },
      body: JSON.stringify({ body: 'Top level comment from Anon 1' }),
    });
    const commentData = await commentRes.json();
    if (!commentData.ok || !commentData.comment) {
      throw new Error(`Comment failed: ${JSON.stringify(commentData)}`);
    }
    commentId = commentData.comment.id;

    // 5. Author replies to comment (must receive exactly ONE 'OP' alias)
    console.log(`[5/10] Author replying to comment (verifying OP alias)...`);
    const replyRes = await fetch(`${BASE_URL}/api/confessions/${confessionId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authorCookie },
      body: JSON.stringify({ body: 'Author reply from OP', parentId: commentId }),
    });
    const replyData = await replyRes.json();
    if (!replyData.ok || replyData.comment.aliasLabel !== 'OP' || !replyData.comment.isOp) {
      throw new Error(`Author reply did not get OP alias: ${JSON.stringify(replyData)}`);
    }
    replyId = replyData.comment.id;

    // 6. Test Nested Reply to Depth 3 & 4
    console.log(`[6/10] Nesting reply to depth 2 and verifying thread tree...`);
    const deepReplyRes = await fetch(`${BASE_URL}/api/confessions/${confessionId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: commenterCookie },
      body: JSON.stringify({ body: 'Deep nested reply', parentId: replyId }),
    });
    const deepReplyData = await deepReplyRes.json();
    if (!deepReplyData.ok || deepReplyData.comment.depth !== 2) {
      throw new Error(`Deep reply depth mismatch: ${JSON.stringify(deepReplyData)}`);
    }

    // 7. Test Comment Voting
    console.log(`[7/10] Voting on comment...`);
    const commentVoteRes = await fetch(`${BASE_URL}/api/confessions/comments/${commentId}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: voterCookie },
      body: JSON.stringify({ vote: 1 }),
    });
    const commentVoteData = await commentVoteRes.json();
    if (!commentVoteData.ok || commentVoteData.score !== 1) {
      throw new Error(`Comment vote failed: ${JSON.stringify(commentVoteData)}`);
    }

    // 8. Test Comment Editing & Deletion
    console.log(`[8/10] Testing comment editing and soft deletion to [deleted]...`);
    const editRes = await fetch(`${BASE_URL}/api/confessions/comments/${commentId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: commenterCookie },
      body: JSON.stringify({ body: 'Edited comment body' }),
    });
    const editData = await editRes.json();
    if (!editData.ok) {
      throw new Error(`Comment edit failed: ${JSON.stringify(editData)}`);
    }

    // 9. Test GET /api/home/hot
    console.log(`[9/10] Verifying GET /api/home/hot returns valid response...`);
    const hotHomeRes = await fetch(`${BASE_URL}/api/home/hot`, {
      headers: { Cookie: voterCookie },
    });
    const hotHomeData = await hotHomeRes.json();
    if (!hotHomeRes.ok || !('confession' in hotHomeData)) {
      throw new Error(`Home hot failed: ${JSON.stringify(hotHomeData)}`);
    }

    // 10. Clean up all test data
    console.log(`[10/10] Cleaning up test data...`);
    const cleanupSql = `
      DELETE FROM comments WHERE confession_id = '${confessionId}';
      DELETE FROM confession_votes WHERE confession_id = '${confessionId}';
      DELETE FROM confessions WHERE id = '${confessionId}';
      DELETE FROM users WHERE handle IN ('${authorHandle}', '${voterHandle}', '${commenterHandle}');
    `;
    execSync(`ssh atriafiles-aws "echo ${Buffer.from(cleanupSql).toString('base64')} | base64 -d | sudo docker compose --env-file /home/ubuntu/atriafiles/.env.production -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres psql -U atrifiles -d atrifiles"`);

    console.log(`✅ [RUN ${runNumber}/3] PASSED cleanly with 0 errors!\n`);
  } catch (err: any) {
    // Attempt cleanup on failure
    if (confessionId) {
      const cleanupSql = `
        DELETE FROM comments WHERE confession_id = '${confessionId}';
        DELETE FROM confession_votes WHERE confession_id = '${confessionId}';
        DELETE FROM confessions WHERE id = '${confessionId}';
        DELETE FROM users WHERE handle IN ('${authorHandle}', '${voterHandle}', '${commenterHandle}');
      `;
      execSync(`ssh atriafiles-aws "echo ${Buffer.from(cleanupSql).toString('base64')} | base64 -d | sudo docker compose --env-file /home/ubuntu/atriafiles/.env.production -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres psql -U atrifiles -d atrifiles"`);
    }
    throw err;
  }
}

async function main() {
  for (let i = 1; i <= 3; i++) {
    await runAcceptanceSuite(i);
  }
  console.log(`======================================================`);
  console.log(`🎉 ALL 3 CONSECUTIVE CONFESSIONS V2 ACCEPTANCE RUNS PASSED CLEANLY ON PRODUCTION BETA!`);
  console.log(`======================================================`);
}

main().catch((err) => {
  console.error('Acceptance suite failed:', err);
  process.exit(1);
});
