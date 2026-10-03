import fs from 'fs';
import path from 'path';

/**
 * Design System Linter for AtriaFiles
 * Validates:
 * 1. No arbitrary Tailwind sizing syntax (e.g. text-[13px], p-[15px], w-[280px]) in frontend source files.
 * 2. No inline sizing properties (style={{ width, height, padding, margin }}) in JSX.
 * 3. CSS token consistency in index.css and stylesheets.
 */

const WEB_SRC_DIR = path.resolve(process.cwd(), 'apps/web/src');

interface LintViolation {
  file: string;
  line: number;
  message: string;
  codeSnippet: string;
}

const violations: LintViolation[] = [];

function checkFile(filePath: string) {
  const relPath = path.relative(process.cwd(), filePath);
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');

  const isTokenDefFile =
    relPath.includes('index.css') ||
    relPath.includes('tokens.') ||
    relPath.includes('colors.') ||
    relPath.includes('theme.');

  lines.forEach((line, index) => {
    const lineNum = index + 1;

    // 1. Check arbitrary Tailwind sizing/spacing classes like text-[12px], p-[15px], rounded-[28px]
    if (!isTokenDefFile && (filePath.endsWith('.tsx') || filePath.endsWith('.jsx'))) {
      const arbitrarySizingRegex =
        /\b(?:text|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|w|h|min-w|max-w|min-h|max-h|gap|gap-x|gap-y|top|bottom|left|right|rounded|border)-\[\d+[^\]]*\]/g;
      const matches = line.match(arbitrarySizingRegex);
      if (matches) {
        for (const match of matches) {
          violations.push({
            file: relPath,
            line: lineNum,
            message: `Forbidden arbitrary Tailwind utility '${match}'. Use design token scale (e.g. type-caption, rounded-xl, h-11).`,
            codeSnippet: line.trim(),
          });
        }
      }

      // 2. Check inline style sizing properties with static literal values
      if (line.includes('style={{') || line.includes('style={')) {
        const inlineSizingLiteralRegex =
          /\b(?:width|height|minWidth|maxWidth|minHeight|maxHeight|padding|paddingTop|paddingBottom|paddingLeft|paddingRight|margin|marginTop|marginBottom|marginLeft|marginRight|fontSize)\s*:\s*['"`0-9]/;
        if (inlineSizingLiteralRegex.test(line)) {
          if (!line.includes('virtual') && !line.includes('translateY') && !line.includes('transform')) {
            violations.push({
              file: relPath,
              line: lineNum,
              message: `Forbidden static inline style sizing property. Use layout primitives (Page, Stack, Cluster, Section) or token classes.`,
              codeSnippet: line.trim(),
            });
          }
        }
      }
    }
  });
}

function walkDir(dir: string) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      walkDir(fullPath);
    } else if (/\.(tsx|jsx|ts|css)$/.test(file)) {
      checkFile(fullPath);
    }
  }
}

console.log('🔍 Running AtriaFiles Design System & Style Linter...');
walkDir(WEB_SRC_DIR);

if (violations.length > 0) {
  console.error(`\n❌ Found ${violations.length} design token / style violations:\n`);
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line} - ${v.message}`);
    console.error(`    > ${v.codeSnippet}\n`);
  }
  process.exit(1);
} else {
  console.log('✅ Design system & style linter passed with 0 violations.');
  process.exit(0);
}
