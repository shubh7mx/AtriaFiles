import { execSync } from 'child_process';

const isConfirm = process.argv.includes('--confirm');

async function main() {
  console.log(`======================================================`);
  console.log(`🧹 [Test Data Cleanup] Running on Production Beta Database`);
  console.log(`Mode: ${isConfirm ? '🔴 LIVE DELETION (--confirm)' : '🟡 DRY RUN (default)'}`);
  console.log(`======================================================\n`);

  const safeInspectSql = `
    -- 1. Ensure columns exist
    ALTER TABLE users ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE confessions ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE comments ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE comments ADD COLUMN IF NOT EXISTS depth INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE comments ADD COLUMN IF NOT EXISTS path TEXT NOT NULL DEFAULT '';
    ALTER TABLE confession_votes ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE comment_votes ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE collab_posts ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE collab_requests ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE collab_members ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT false;

    -- 2. Mark existing test records
    UPDATE confessions SET is_test = true WHERE body ILIKE '%acceptance%' OR body ILIKE '%test confession%' OR body ILIKE '%evaluation%';
    UPDATE comments SET is_test = true WHERE body ILIKE '%acceptance%' OR body ILIKE '%test comment%';
    UPDATE collab_posts SET is_test = true WHERE title ILIKE '%acceptance%' OR title ILIKE '%test project%' OR description ILIKE '%acceptance%';
    UPDATE messages SET is_test = true WHERE body ILIKE '%acceptance%' OR body ILIKE '%Idempotency test message%' OR body ILIKE '%Seeded public message%';
    UPDATE users SET is_test = true WHERE handle ILIKE 'test_%' OR handle ILIKE 'demo_%' OR handle ILIKE 'testuser%' OR handle ILIKE 'author_%' OR handle ILIKE 'voter_%' OR handle ILIKE 'commenter_%' OR handle ILIKE 'creator_%' OR handle ILIKE 'requester_%';

    -- 3. Report test records
    SELECT 'confessions' AS table_name, count(*) AS test_records FROM confessions WHERE is_test = true
    UNION ALL
    SELECT 'comments', count(*) FROM comments WHERE is_test = true
    UNION ALL
    SELECT 'confession_votes', count(*) FROM confession_votes WHERE is_test = true
    UNION ALL
    SELECT 'comment_votes', count(*) FROM comment_votes WHERE is_test = true
    UNION ALL
    SELECT 'collab_posts', count(*) FROM collab_posts WHERE is_test = true
    UNION ALL
    SELECT 'collab_requests', count(*) FROM collab_requests WHERE is_test = true
    UNION ALL
    SELECT 'collab_members', count(*) FROM collab_members WHERE is_test = true
    UNION ALL
    SELECT 'messages', count(*) FROM messages WHERE is_test = true
    UNION ALL
    SELECT 'users', count(*) FROM users WHERE is_test = true;
  `;

  // Write inspect SQL to remote and execute via base64
  const base64Inspect = Buffer.from(safeInspectSql).toString('base64');
  execSync(`ssh atriafiles-aws "echo ${base64Inspect} | base64 -d > /home/ubuntu/atriafiles/inspect_cleanup.sql"`);
  const output = execSync(`ssh atriafiles-aws "cat /home/ubuntu/atriafiles/inspect_cleanup.sql | sudo docker compose --env-file /home/ubuntu/atriafiles/.env.production -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres psql -U atrifiles -d atrifiles"`).toString();

  console.log(`📊 Test Records Found in Production Database:\n`);
  console.log(output);

  if (!isConfirm) {
    console.log(`\n⚠️  DRY RUN COMPLETED. No rows were deleted.`);
    console.log(`To delete these test records, rerun with --confirm: npm run cleanup:test-data -- --confirm`);
    return;
  }

  // Delete test records
  const deleteSql = `
    DELETE FROM comments WHERE is_test = true;
    DELETE FROM confession_votes WHERE is_test = true;
    DELETE FROM comment_votes WHERE is_test = true;
    DELETE FROM confessions WHERE is_test = true;
    DELETE FROM collab_requests WHERE is_test = true;
    DELETE FROM collab_members WHERE is_test = true;
    DELETE FROM collab_posts WHERE is_test = true;
    DELETE FROM messages WHERE is_test = true;
    DELETE FROM users WHERE is_test = true;
    SELECT 'CLEANUP_SUCCESS' AS result;
  `;
  const base64Delete = Buffer.from(deleteSql).toString('base64');
  execSync(`ssh atriafiles-aws "echo ${base64Delete} | base64 -d > /home/ubuntu/atriafiles/delete_cleanup.sql"`);
  const deleteOutput = execSync(`ssh atriafiles-aws "cat /home/ubuntu/atriafiles/delete_cleanup.sql | sudo docker compose --env-file /home/ubuntu/atriafiles/.env.production -f /home/ubuntu/atriafiles/docker-compose.prod.yml exec -T postgres psql -U atrifiles -d atrifiles"`).toString();
  console.log(`\n✅ Deletion Output:\n`, deleteOutput);
}

main().catch((err) => {
  console.error('Error running test data cleanup:', err);
  process.exit(1);
});
