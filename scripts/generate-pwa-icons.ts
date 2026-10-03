import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const PUBLIC_DIR = path.resolve(process.cwd(), 'apps/web/public');

const SVG_ICON = `<svg width="512" height="512" viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="512" height="512" rx="96" fill="#07070A"/>
  <path d="M128 160H224L256 192H384C392.837 192 400 199.163 400 208V352C400 360.837 392.837 368 384 368H128C119.163 368 112 360.837 112 352V176C112 167.163 119.163 160 128 160Z" stroke="#E5202F" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M112 224H400" stroke="#E5202F" stroke-width="24"/>
</svg>`;

async function generateAllIcons() {
  console.log('🖼️ Generating official PWA PNG icons from SVG...');
  const svgBuffer = Buffer.from(SVG_ICON);

  // 1. pwa-192x192.png
  await sharp(svgBuffer).resize(192, 192).png().toFile(path.join(PUBLIC_DIR, 'pwa-192x192.png'));

  // 2. pwa-512x512.png
  await sharp(svgBuffer).resize(512, 512).png().toFile(path.join(PUBLIC_DIR, 'pwa-512x512.png'));

  // 3. apple-touch-icon.png (180x180)
  await sharp(svgBuffer).resize(180, 180).png().toFile(path.join(PUBLIC_DIR, 'apple-touch-icon.png'));

  // 4. favicon.ico (48x48 png fallback)
  await sharp(svgBuffer).resize(48, 48).png().toFile(path.join(PUBLIC_DIR, 'favicon.ico'));

  console.log('✅ Generated pwa-192x192.png, pwa-512x512.png, apple-touch-icon.png, favicon.ico');
}

generateAllIcons().catch(console.error);
