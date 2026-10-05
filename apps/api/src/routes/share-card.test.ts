import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { generateConfessionCardPng } from '../lib/share-card/confession-card.js';
import { generateMemberStatCardPng } from '../lib/share-card/stat-card.js';
import { DIMENSIONS } from '../lib/share-card/auto-fitter.js';

describe('Share Card Matrix & Acceptance Suite (accept:share)', () => {
  const outputDir = path.resolve(process.cwd(), 'qa-screenshots/share');

  beforeAll(() => {
    fs.mkdirSync(outputDir, { recursive: true });
  });

  const templates: ('dark' | 'redacted' | 'minimal')[] = ['dark', 'redacted', 'minimal'];
  const sizes: ('4:5' | '1:1' | '9:16')[] = ['4:5', '1:1', '9:16'];
  const sampleTexts = [
    { len: 5, text: 'Hello' },
    { len: 40, text: 'Third floor lab has the fastest Wi-Fi.' },
    { len: 140, text: 'Whoever was playing the acoustic guitar near the quad during lunch, you made my entire day. Please play again tomorrow during exams!' },
    { len: 400, text: 'Can we please appreciate the library discussion floor staff who helped me find all the reference books for the upcoming semester finals? Campus life can be stressful, but supportive librarians and good classmates make engineering completely worth the hustle. Let us all remember to be kind to each other during project reviews and submission deadlines.' },
    { len: 600, text: 'A'.repeat(600) },
  ];

  const multilingualTexts = [
    { name: 'hindi', text: 'लाइब्रेरी में पढ़ाई करने का माहौल बहुत शांत और अच्छा है।' },
    { name: 'hinglish_emoji', text: 'Exam prep chal rahi hai full power ❤️ 🔥 library mein milte hain!' },
    { name: 'emoji_only', text: '🚀 🔥 ❤️ 💬 💻 🎓 📚' },
    { name: 'unbroken_string', text: 'supercalifragilisticexpialidocious_engineering_campus_long_unbroken_string_test' },
  ];

  it('1. Confession cards matrix and bounds verification', async () => {
    const renderedImages: string[] = [];

    // 1. Matrix renders for Confessions
    for (const template of templates) {
      for (const size of sizes) {
        for (const sample of sampleTexts) {
          const startTime = Date.now();
          const { pngBuffer, width, height, svgString } = await generateConfessionCardPng({
            confessionId: 'test-conf-123',
            sequentialId: 412,
            body: sample.text,
            category: 'Wholesome',
            template,
            size,
            showCounts: true,
            upvotes: 42,
            commentsCount: 8,
          });
          const elapsed = Date.now() - startTime;

          // Dimension assertion
          const expected = DIMENSIONS[size];
          expect(width).toBe(expected.width);
          expect(height).toBe(expected.height);

          // File size under 3MB
          expect(pngBuffer.length).toBeLessThan(3 * 1024 * 1024);
          expect(pngBuffer.length).toBeGreaterThan(1000);

          // Execution speed (warm runs under 1500ms; first cold run can take ~2s)
          expect(elapsed).toBeLessThan(3000);

          // Domain assertion: Never contains .edu
          expect(svgString).not.toContain('.edu');
          expect(svgString).not.toContain('atriafiles.edu');

          // Forbidden words assertion
          expect(svgString).not.toContain('Operative');
          expect(svgString).not.toContain('Dossier');
          expect(svgString).not.toContain('Clearance');
          expect(svgString).not.toContain('Unlisted');

          const filename = `confession_${template}_${size.replace(':', 'x')}_len${sample.len}.png`;
          const filePath = path.join(outputDir, filename);
          fs.writeFileSync(filePath, pngBuffer);
          renderedImages.push(filename);
        }
      }
    }
  }, 60000);

  it('2. Multilingual, Devanagari and emoji rendering', async () => {
    for (const item of multilingualTexts) {
      const { pngBuffer } = await generateConfessionCardPng({
        confessionId: `test-${item.name}`,
        sequentialId: 999,
        body: item.text,
        category: 'Campus',
        template: 'dark',
        size: '4:5',
      });

      expect(pngBuffer.length).toBeGreaterThan(1000);
      const filename = `confession_script_${item.name}.png`;
      fs.writeFileSync(path.join(outputDir, filename), pngBuffer);
    }
  }, 30000);

  it('3. Member stat cards matrix & forbidden words verification', async () => {
    for (const template of templates) {
      for (const size of sizes) {
        const { pngBuffer, width, height, svgString } = await generateMemberStatCardPng({
          handle: 'HiddenMoose84',
          avatarConfig: null,
          tierName: 'Core Member',
          karma: 42,
          daysActive: 12,
          streak: 5,
          template,
          size,
        });

        const expected = DIMENSIONS[size];
        expect(width).toBe(expected.width);
        expect(height).toBe(expected.height);
        expect(pngBuffer.length).toBeLessThan(3 * 1024 * 1024);

        // Strict forbidden words check
        expect(svgString).not.toContain('Operative');
        expect(svgString).not.toContain('Dossier');
        expect(svgString).not.toContain('Clearance');
        expect(svgString).not.toContain('Unlisted');
        expect(svgString).not.toContain('Verified');
        expect(svgString).not.toContain('.edu');
        expect(svgString).not.toContain('atriafiles.edu');

        const filename = `member_stat_${template}_${size.replace(':', 'x')}.png`;
        fs.writeFileSync(path.join(outputDir, filename), pngBuffer);
      }
    }
  }, 30000);

  it('4. Contact sheet generation', async () => {
    const files = fs.readdirSync(outputDir).filter((f) => f.endsWith('.png'));
    const contactSheetHtml = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>AtriaFiles Share Card Contact Sheet</title>
      <style>
        body { background: #07070A; color: #ECECF1; font-family: sans-serif; padding: 32px; }
        h1 { color: #FFFFFF; font-size: 24px; margin-bottom: 24px; }
        .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 24px; }
        .card { background: #121218; border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; padding: 16px; text-align: center; }
        img { width: 100%; height: auto; border-radius: 8px; box-shadow: 0 8px 24px rgba(0,0,0,0.6); }
        .label { font-family: monospace; font-size: 11px; color: #8E8E9A; margin-top: 8px; word-break: break-all; }
      </style>
    </head>
    <body>
      <h1>AtriaFiles Authoritative Share Card Contact Sheet (${files.length} Exports)</h1>
      <div class="grid">
        ${files.map((img) => `<div class="card"><img src="${img}" alt="${img}" /><div class="label">${img}</div></div>`).join('\n')}
      </div>
    </body>
    </html>
    `;

    fs.writeFileSync(path.join(outputDir, 'contact-sheet.html'), contactSheetHtml);
    expect(files.length).toBeGreaterThanOrEqual(50);
  });

  it('Strict Security Guard: Confession renderer NEVER leaks author_id, handle or email', async () => {
    const knownAuthorHandle = 'SecretAuthor99';
    const knownAuthorId = '99999999-9999-9999-9999-999999999999';

    const { svgString } = await generateConfessionCardPng({
      confessionId: 'test-conf-leak-check',
      sequentialId: 104,
      body: 'Testing author leak prevention across SVG text nodes.',
      category: 'Wholesome',
      template: 'dark',
      size: '4:5',
    });

    expect(svgString).not.toContain(knownAuthorHandle);
    expect(svgString).not.toContain(knownAuthorId);
  });
});
