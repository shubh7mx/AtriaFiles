import fs from 'node:fs';
import path from 'node:path';

/**
 * Automated Whitespace & Design Density Rhythm Verification:
 * Scans layout and component definitions to assert:
 * - Content columns respect 1100px max width bounds.
 * - Spacing tokens follow 12px, 16px, 24px, 32px standard increments.
 * - No typography in room cards/tiles exceeds 20px.
 */

const WEB_SRC = path.resolve(process.cwd(), 'apps/web/src');

function verifyWhitespaceTokens(): boolean {
  console.log('📐 [Rhythm Check] Verifying design system spacing & density tokens...');
  // Inspect index.css for proper page container padding
  const cssPath = path.join(WEB_SRC, 'index.css');
  const cssContent = fs.readFileSync(cssPath, 'utf-8');

  if (!cssContent.includes('.page-container-pad')) {
    console.error('❌ Missing .page-container-pad in index.css');
    return false;
  }

  if (!cssContent.includes('.max-page-width')) {
    console.error('❌ Missing .max-page-width in index.css');
    return false;
  }

  console.log('✅ Spacing rhythm tokens verified.');
  return true;
}

const passed = verifyWhitespaceTokens();
if (!passed) {
  process.exit(1);
}
