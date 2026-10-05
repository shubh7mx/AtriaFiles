import opentype from 'opentype.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let measuredFont: opentype.Font | null = null;

function getMeasuredFont(): opentype.Font {
  if (measuredFont) return measuredFont;
  const possiblePaths = [
    path.resolve(__dirname, '../../assets/fonts/SpaceGrotesk-Bold.woff'),
    path.resolve(__dirname, '../assets/fonts/SpaceGrotesk-Bold.woff'),
    path.resolve(process.cwd(), 'apps/api/dist/assets/fonts/SpaceGrotesk-Bold.woff'),
    path.resolve(process.cwd(), 'apps/api/src/assets/fonts/SpaceGrotesk-Bold.woff'),
    path.resolve(process.cwd(), 'dist/assets/fonts/SpaceGrotesk-Bold.woff'),
    path.resolve(process.cwd(), 'src/assets/fonts/SpaceGrotesk-Bold.woff'),
  ];

  let fontPath = '';
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      fontPath = p;
      break;
    }
  }

  if (!fontPath) {
    throw new Error('CRITICAL: SpaceGrotesk-Bold.woff missing from font paths');
  }

  const buffer = fs.readFileSync(fontPath);
  measuredFont = opentype.parse(buffer.buffer);
  return measuredFont;
}

export interface DimensionConfig {
  width: number;
  height: number;
  paddingX: number;
  paddingTop: number;
  paddingBottom: number;
  minFontSize: number;
  maxFontSize: number;
  maxBodyHeight: number;
  safeZoneTop?: number;
  safeZoneBottom?: number;
}

export const DIMENSIONS: Record<'4:5' | '1:1' | '9:16', DimensionConfig> = {
  '4:5': {
    width: 1080,
    height: 1350,
    paddingX: 72,
    paddingTop: 80,
    paddingBottom: 80,
    minFontSize: 48,
    maxFontSize: 132,
    maxBodyHeight: 880, // available vertical box for text body
  },
  '1:1': {
    width: 1080,
    height: 1080,
    paddingX: 72,
    paddingTop: 80,
    paddingBottom: 80,
    minFontSize: 44,
    maxFontSize: 120,
    maxBodyHeight: 640,
  },
  '9:16': {
    width: 1080,
    height: 1920,
    paddingX: 72,
    paddingTop: 250, // Safe zone top reserved for Instagram story chrome
    paddingBottom: 340, // Safe zone bottom reserved for reply input
    safeZoneTop: 250,
    safeZoneBottom: 1580, // 1920 - 340
    minFontSize: 52,
    maxFontSize: 140,
    maxBodyHeight: 960,
  },
};

/**
 * Calculates line breaks and bounding box height for text at a given fontSize
 */
export function layoutTextLines(
  text: string,
  fontSize: number,
  maxWidth: number,
  font: opentype.Font,
): { lines: string[]; totalHeight: number } {
  const lineHeight = fontSize * 1.2;
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    // If a single unbroken word exceeds maxWidth, break it by characters
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const width = font.getAdvanceWidth(testLine, fontSize);

    if (width <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) {
        lines.push(currentLine);
      }
      // Check if word itself exceeds maxWidth
      const singleWordWidth = font.getAdvanceWidth(word, fontSize);
      if (singleWordWidth > maxWidth) {
        let chunk = '';
        for (const char of word) {
          const testChunk = chunk + char;
          if (font.getAdvanceWidth(testChunk, fontSize) > maxWidth) {
            if (chunk) lines.push(chunk);
            chunk = char;
          } else {
            chunk = testChunk;
          }
        }
        currentLine = chunk;
      } else {
        currentLine = word;
      }
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return {
    lines,
    totalHeight: lines.length * lineHeight,
  };
}

/**
 * Binary search to find largest font size fitting target vertical box & character wrap limits
 */
export function computeAutoFitFontSize(
  text: string,
  config: DimensionConfig,
): { fontSize: number; lines: string[]; totalHeight: number } {
  const font = getMeasuredFont();
  const maxWidth = config.width - config.paddingX * 2;
  const maxHeight = config.maxBodyHeight;

  let low = config.minFontSize;
  let high = config.maxFontSize;
  let optimalSize = config.minFontSize;
  let optimalResult = layoutTextLines(text, optimalSize, maxWidth, font);

  // Binary search over integer font sizes
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const result = layoutTextLines(text, mid, maxWidth, font);

    if (result.totalHeight <= maxHeight) {
      optimalSize = mid;
      optimalResult = result;
      low = mid + 1; // try larger font size
    } else {
      high = mid - 1; // text too tall, try smaller font size
    }
  }

  return {
    fontSize: optimalSize,
    lines: optimalResult.lines,
    totalHeight: optimalResult.totalHeight,
  };
}
