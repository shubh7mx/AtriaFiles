import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { users } from '../db/schema/tables.js';
import { getTableColumns } from 'drizzle-orm';

describe('Data Inventory & Legal Compliance Audits', () => {
  it('ensures DATA_INVENTORY.md exists and documents user columns', () => {
    let docPath = 'docs/legal/DATA_INVENTORY.md';
    if (!fs.existsSync(docPath)) {
      docPath = path.resolve(process.cwd(), '../../docs/legal/DATA_INVENTORY.md');
    }
    expect(fs.existsSync(docPath)).toBe(true);

    const docContent = fs.readFileSync(docPath, 'utf-8');
    const userCols = Object.keys(getTableColumns(users));

    // Confirm that key fields are referenced in inventory
    expect(docContent).toContain('email_hash');
    expect(docContent).toContain('handle');
    expect(docContent).toContain('avatar_config');
    expect(userCols).toContain('emailHash');
    expect(userCols).toContain('handle');
  });

  it('guarantees no raw email address column exists on users table', () => {
    const userCols = Object.keys(getTableColumns(users));
    expect(userCols).not.toContain('email');
    expect(userCols).not.toContain('rawEmail');
    expect(userCols).not.toContain('usn');
    expect(userCols).not.toContain('rollNumber');
  });
});
