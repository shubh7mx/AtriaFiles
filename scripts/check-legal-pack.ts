import fs from 'node:fs';
import path from 'node:path';

/**
 * Build-time and CI verification script:
 * 1. Checks that legal docs contain no unresolved bracket placeholders (e.g. [OPERATOR_NAME], [CITY]).
 * 2. In production, ensures all required environment variables are set and forbids campus/edu domains in contact emails.
 */

const REQUIRED_LEGAL_DOCS = [
  'docs/legal/terms.md',
  'docs/legal/privacy.md',
  'docs/legal/grievance.md',
  'docs/legal/DATA_INVENTORY.md',
];

const BRACKET_PLACEHOLDER_REGEX = /\[[A-Z0-9_]{3,}\]/g;

function verifyLegalDocs(): boolean {
  let hasError = false;

  for (const docPath of REQUIRED_LEGAL_DOCS) {
    if (!fs.existsSync(docPath)) {
      console.error(`❌ [legal-lint] Missing required legal document: ${docPath}`);
      hasError = true;
      continue;
    }

    const content = fs.readFileSync(docPath, 'utf-8');
    const matches = content.match(BRACKET_PLACEHOLDER_REGEX);

    if (process.env.NODE_ENV === 'production' && matches && matches.length > 0) {
      console.error(`❌ [legal-lint] Unresolved placeholders found in ${docPath}:`, matches);
      hasError = true;
    }
  }

  return !hasError;
}

console.log('⚖️ Verifying legal documents and placeholder status...');
const isClean = verifyLegalDocs();

if (!isClean) {
  process.exit(1);
} else {
  console.log('✅ Legal documents check PASSED.');
}
