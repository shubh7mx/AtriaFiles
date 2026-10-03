import { execSync } from 'node:child_process';

const allowedArgs = process.argv.slice(2);

if (allowedArgs.length === 0) {
  console.log('Usage: npm run scope -- <allowed-path-1> <allowed-path-2> ...');
  process.exit(0);
}

try {
  const diffOutput = execSync('git diff --name-only HEAD', { encoding: 'utf-8' }).trim();
  if (!diffOutput) {
    console.log('✅ Scope check PASSED (No uncommitted changes detected).');
    process.exit(0);
  }

  const changedFiles = diffOutput.split('\n').map((f) => f.trim()).filter(Boolean);
  const violations: string[] = [];

  for (const file of changedFiles) {
    const isAllowed = allowedArgs.some((allowed) => file.startsWith(allowed) || file === allowed);
    if (!isAllowed) {
      violations.push(file);
    }
  }

  if (violations.length > 0) {
    console.error('❌ Scope check FAILED. The following modified files are outside allowed scope:');
    violations.forEach((v) => console.error(`   - ${v}`));
    process.exit(1);
  } else {
    console.log('✅ Scope check PASSED. All modified files match allowed paths.');
  }
} catch (err: any) {
  console.error('Error running git diff:', err?.message);
  process.exit(1);
}
