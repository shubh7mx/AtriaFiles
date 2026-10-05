import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { getLoadedFonts, loadLocalEmojiAsset } from './font-loader.js';
import { DIMENSIONS, computeAutoFitFontSize } from './auto-fitter.js';
import { ATRIAFILES_LOGO_DATA_URI } from '@atrifiles/shared';
import { env } from '../../config.js';

export interface ConfessionShareCardOptions {
  confessionId: string;
  sequentialId: number;
  body: string;
  category: string;
  forLabel?: string | undefined;
  template?: 'dark' | 'redacted' | 'minimal' | undefined;
  size?: '4:5' | '1:1' | '9:16' | undefined;
  showCounts?: boolean | undefined;
  upvotes?: number | undefined;
  commentsCount?: number | undefined;
  sharedByHandle?: string | undefined;
  sharedByAvatarSeed?: number | undefined;
}

export async function generateConfessionCardPng(
  options: ConfessionShareCardOptions,
): Promise<{ pngBuffer: Buffer; width: number; height: number; svgString: string }> {
  const sizeKey = options.size || '4:5';
  const template = options.template || 'dark';
  const config = DIMENSIONS[sizeKey] || DIMENSIONS['4:5'];

  // Clean & truncate text beyond 600 characters
  let text = options.body.trim();
  let isTruncated = false;
  if (text.length > 600) {
    text = text.slice(0, 597).trim() + '...';
    isTruncated = true;
  }

  // 1. Compute optimal font size
  const { fontSize } = computeAutoFitFontSize(text, config);

  // 2. Safe format sequential ID
  const seqFormatted = String(options.sequentialId).padStart(4, '0');
  const domain = env.SITE_URL ? new URL(env.SITE_URL).hostname.replace(/^www\./, '') : 'atriafiles.social';

  // Satori React-like Virtual DOM Tree
  const element = {
    type: 'div',
    props: {
      style: {
        width: `${config.width}px`,
        height: `${config.height}px`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: '#07070A',
        color: '#ECECF1',
        paddingLeft: `${config.paddingX}px`,
        paddingRight: `${config.paddingX}px`,
        paddingTop: `${config.paddingTop}px`,
        paddingBottom: `${config.paddingBottom}px`,
        position: 'relative',
        boxSizing: 'border-box',
        overflow: 'hidden',
        fontFamily: 'Inter',
      },
      children: [
        // 1. Background Atmosphere (Dark template: centered radial glow)
        template === 'dark' && {
          type: 'div',
          props: {
            style: {
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'radial-gradient(ellipse 65% 50% at 50% 50%, rgba(229, 32, 47, 0.16) 0%, rgba(163, 0, 26, 0.04) 55%, transparent 80%)',
              pointerEvents: 'none',
            },
          },
        },

        // Top Accent Hairline for Redacted template
        template === 'redacted' && {
          type: 'div',
          props: {
            style: {
              position: 'absolute',
              top: 0,
              left: 72,
              right: 72,
              height: '4px',
              backgroundColor: '#E5202F',
              boxShadow: '0 0 16px rgba(229, 32, 47, 0.8)',
            },
          },
        },

        // 2. Header Section
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              zIndex: 10,
            },
            children: [
              // Left: Anonymous Avatar & Meta
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '16px',
                  },
                  children: [
                    // Neutral Anonymous Avatar (constant for all confessions)
                    {
                      type: 'div',
                      props: {
                        style: {
                          width: '56px',
                          height: '56px',
                          borderRadius: '28px',
                          backgroundColor: '#1E1E26',
                          border: '2px solid rgba(255, 255, 255, 0.12)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#8E8E9A',
                        },
                        children: {
                          type: 'svg',
                          props: {
                            width: '28',
                            height: '28',
                            viewBox: '0 0 24 24',
                            fill: 'none',
                            stroke: '#8E8E9A',
                            strokeWidth: '2',
                            strokeLinecap: 'round',
                            strokeLinejoin: 'round',
                            children: [
                              { type: 'path', props: { d: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2' } },
                              { type: 'circle', props: { cx: '12', cy: '7', r: '4' } },
                            ],
                          },
                        },
                      },
                    },
                    // Meta details
                    {
                      type: 'div',
                      props: {
                        style: {
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                        },
                        children: [
                          {
                            type: 'span',
                            props: {
                              style: {
                                fontSize: '20px',
                                fontWeight: 700,
                                color: '#FFFFFF',
                                fontFamily: 'Inter',
                              },
                              children: 'Anonymous',
                            },
                          },
                          {
                            type: 'span',
                            props: {
                              style: {
                                fontSize: '15px',
                                fontFamily: 'JetBrains Mono',
                                color: '#8E8E9A',
                              },
                              children: options.forLabel
                                ? `Confession #${seqFormatted} · ${options.forLabel}`
                                : `Confession #${seqFormatted}`,
                            },
                          },
                        ],
                      },
                    },
                  ],
                },
              },

              // Right: Category Pill
              {
                type: 'div',
                props: {
                  style: {
                    padding: '8px 18px',
                    borderRadius: '20px',
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    fontSize: '15px',
                    fontWeight: 600,
                    color: '#ECECF1',
                    fontFamily: 'Inter',
                  },
                  children: options.category || 'Wholesome',
                },
              },
            ],
          },
        },

        // 3. Center Body Section (Vertically centered)
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              flex: 1,
              width: '100%',
              zIndex: 10,
              paddingTop: '24px',
              paddingBottom: '24px',
            },
            children: [
              // Decorative opening quote
              template !== 'minimal' && {
                type: 'div',
                props: {
                  style: {
                    color: '#E5202F',
                    fontSize: '160px',
                    fontFamily: 'Space Grotesk',
                    fontWeight: 800,
                    lineHeight: 0.8,
                    marginBottom: '8px',
                    display: 'flex',
                  },
                  children: '“',
                },
              },

              // Main Text Body
              {
                type: 'div',
                props: {
                  style: {
                    fontSize: `${fontSize}px`,
                    fontWeight: 800,
                    fontFamily: 'Space Grotesk',
                    lineHeight: 1.2,
                    color: '#FFFFFF',
                    letterSpacing: '-0.03em',
                    display: 'flex',
                    flexDirection: 'column',
                  },
                  children: text,
                },
              },

              // Truncation note if over 600 chars
              isTruncated && {
                type: 'div',
                props: {
                  style: {
                    marginTop: '16px',
                    fontSize: '18px',
                    fontFamily: 'JetBrains Mono',
                    color: '#FF4455',
                    fontWeight: 600,
                  },
                  children: `[ Read more at ${domain} ]`,
                },
              },

              // Optional Votes / Comments count tag
              options.showCounts && Boolean(options.upvotes || options.commentsCount) && {
                type: 'div',
                props: {
                  style: {
                    marginTop: '28px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '24px',
                    fontSize: '18px',
                    fontFamily: 'JetBrains Mono',
                    color: '#8E8E9A',
                  },
                  children: [
                    options.upvotes ? `▲ ${options.upvotes} Upvotes` : null,
                    options.commentsCount ? `💬 ${options.commentsCount} Comments` : null,
                  ].filter(Boolean).join('   ·   '),
                },
              },
            ],
          },
        },

        // 4. Footer Section
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              paddingTop: '24px',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              zIndex: 10,
            },
            children: [
              // Left: Authentic AtriaFiles Logo Icon & Wordmark
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                  },
                  children: [
                    {
                      type: 'img',
                      props: {
                        src: ATRIAFILES_LOGO_DATA_URI,
                        width: 44,
                        height: 44,
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          display: 'flex',
                          alignItems: 'center',
                          fontSize: '26px',
                          fontWeight: 700,
                          fontFamily: 'Space Grotesk',
                          color: '#FFFFFF',
                          letterSpacing: '-0.02em',
                        },
                        children: [
                          { type: 'span', props: { children: 'AtriaFiles' } },
                          { type: 'span', props: { style: { color: '#E5202F' }, children: '_' } },
                        ],
                      },
                    },
                  ],
                },
              },

              // Right: Domain CTA
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '18px',
                    fontFamily: 'Inter',
                  },
                  children: [
                    {
                      type: 'span',
                      props: {
                        style: { color: '#8E8E9A' },
                        children: 'Posted on',
                      },
                    },
                    {
                      type: 'span',
                      props: {
                        style: { color: '#FFFFFF', fontWeight: 600 },
                        children: domain,
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      ].filter(Boolean),
    },
  };

  // Render SVG with Satori
  const svgString = await satori(element as any, {
    width: config.width,
    height: config.height,
    fonts: getLoadedFonts(),
    loadAdditionalAsset: loadLocalEmojiAsset as any,
  });

  // Rasterize to PNG with Resvg
  const resvg = new Resvg(svgString, {
    fitTo: {
      mode: 'width',
      value: config.width,
    },
  });
  const pngBuffer = resvg.render().asPng();

  return {
    pngBuffer,
    width: config.width,
    height: config.height,
    svgString,
  };
}
