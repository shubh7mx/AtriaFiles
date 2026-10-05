import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SatoriOptions } from 'satori';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Local font cache
let fontsLoaded: SatoriOptions['fonts'] | null = null;

export function getLoadedFonts(): SatoriOptions['fonts'] {
  if (fontsLoaded) return fontsLoaded;

  const possibleDirs = [
    path.resolve(__dirname, '../../assets/fonts'),
    path.resolve(__dirname, '../assets/fonts'),
    path.resolve(process.cwd(), 'apps/api/dist/assets/fonts'),
    path.resolve(process.cwd(), 'apps/api/src/assets/fonts'),
    path.resolve(process.cwd(), 'dist/assets/fonts'),
    path.resolve(process.cwd(), 'src/assets/fonts'),
  ];

  let fontsDir = '';
  for (const d of possibleDirs) {
    if (fs.existsSync(path.join(d, 'SpaceGrotesk-Bold.woff'))) {
      fontsDir = d;
      break;
    }
  }

  if (!fontsDir) {
    throw new Error('CRITICAL: Bundled font directory missing');
  }

  const loadFont = (file: string) => {
    const fullPath = path.join(fontsDir, file);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`CRITICAL: Bundled font file missing: ${fullPath}`);
    }
    return fs.readFileSync(fullPath);
  };

  fontsLoaded = [
    {
      name: 'Space Grotesk',
      data: loadFont('SpaceGrotesk-Bold.woff'),
      weight: 800,
      style: 'normal',
    },
    {
      name: 'Space Grotesk',
      data: loadFont('SpaceGrotesk-SemiBold.woff'),
      weight: 600,
      style: 'normal',
    },
    {
      name: 'Space Grotesk',
      data: loadFont('SpaceGrotesk-Regular.woff'),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'Inter',
      data: loadFont('Inter-ExtraBold.woff'),
      weight: 800,
      style: 'normal',
    },
    {
      name: 'Inter',
      data: loadFont('Inter-Bold.woff'),
      weight: 700,
      style: 'normal',
    },
    {
      name: 'Inter',
      data: loadFont('Inter-SemiBold.woff'),
      weight: 600,
      style: 'normal',
    },
    {
      name: 'Inter',
      data: loadFont('Inter-Medium.woff'),
      weight: 500,
      style: 'normal',
    },
    {
      name: 'Inter',
      data: loadFont('Inter-Regular.woff'),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'JetBrains Mono',
      data: loadFont('JetBrainsMono-Bold.woff'),
      weight: 700,
      style: 'normal',
    },
    {
      name: 'JetBrains Mono',
      data: loadFont('JetBrainsMono-Regular.woff'),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'Noto Sans Devanagari',
      data: loadFont('NotoSansDevanagari-Bold.woff'),
      weight: 700,
      style: 'normal',
    },
    {
      name: 'Noto Sans Devanagari',
      data: loadFont('NotoSansDevanagari-Regular.woff'),
      weight: 400,
      style: 'normal',
    },
  ];

  return fontsLoaded;
}

/**
 * Local offline emoji loader powered by @twemoji/svg
 */
export async function loadLocalEmojiAsset(code: string, text: string): Promise<string | undefined> {
  if (code !== 'emoji') return undefined;

  try {
    const hex = [...text]
      .map((c) => c.codePointAt(0)!.toString(16))
      .filter((h) => h !== 'fe0f')
      .join('-');

    // Resolve in node_modules/@twemoji/svg
    const possiblePaths = [
      path.resolve(process.cwd(), 'node_modules/@twemoji/svg', `${hex}.svg`),
      path.resolve(__dirname, '../../node_modules/@twemoji/svg', `${hex}.svg`),
      path.resolve(__dirname, '../../../../node_modules/@twemoji/svg', `${hex}.svg`),
    ];

    for (const p of possiblePaths) {
      if (fs.existsSync(p)) {
        const svgContent = fs.readFileSync(p, 'utf-8');
        return `data:image/svg+xml;base64,${Buffer.from(svgContent).toString('base64')}`;
      }
    }
  } catch (_err) {
    // Graceful fallback
  }

  return undefined;
}
