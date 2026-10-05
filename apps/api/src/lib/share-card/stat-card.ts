import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { getLoadedFonts, loadLocalEmojiAsset } from './font-loader.js';
import { DIMENSIONS } from './auto-fitter.js';
import { renderAvatarSvg, type AvatarConfig, ATRIAFILES_LOGO_DATA_URI } from '@atrifiles/shared';
import { env } from '../../config.js';

export interface MemberStatCardOptions {
  handle: string;
  avatarConfig?: AvatarConfig | null | undefined;
  tierName?: string | undefined;
  karma?: number | undefined;
  daysActive?: number | undefined;
  streak?: number | undefined;
  template?: 'dark' | 'redacted' | 'minimal' | undefined;
  size?: '4:5' | '1:1' | '9:16' | undefined;
}

export async function generateMemberStatCardPng(
  options: MemberStatCardOptions,
): Promise<{ pngBuffer: Buffer; width: number; height: number; svgString: string }> {
  const sizeKey = options.size || '4:5';
  const template = options.template || 'dark';
  const config = DIMENSIONS[sizeKey] || DIMENSIONS['4:5'];
  const domain = env.SITE_URL ? new URL(env.SITE_URL).hostname.replace(/^www\./, '') : 'atriafiles.social';

  // 1. Render user's real BoringAvatar to SVG string, then rasterize as base64 PNG data-url
  const rawAvatarSvg = renderAvatarSvg(options.avatarConfig, 200);
  const avatarResvg = new Resvg(rawAvatarSvg, { fitTo: { mode: 'width', value: 200 } });
  const avatarPngBase64 = `data:image/png;base64,${avatarResvg.render().asPng().toString('base64')}`;

  const cleanHandle = options.handle.replace(/^@/, '');
  const tier = options.tierName || 'Member';

  // Virtual DOM tree for Satori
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
        // 1. Background Atmosphere Glow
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
              background: 'radial-gradient(ellipse 65% 55% at 50% 45%, rgba(229, 32, 47, 0.16) 0%, rgba(163, 0, 26, 0.04) 55%, transparent 80%)',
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

        // 2. Header Section (Only Member chip)
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              width: '100%',
              zIndex: 10,
            },
            children: [
              // Member Badge
              {
                type: 'div',
                props: {
                  style: {
                    padding: '8px 20px',
                    borderRadius: '20px',
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    fontSize: '15px',
                    fontWeight: 600,
                    color: '#ECECF1',
                    fontFamily: 'Inter',
                  },
                  children: 'Member',
                },
              },
            ],
          },
        },

        // 3. Center Hero Section: Real Avatar, Clean Handle & 3 Stat Tiles
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              flex: 1,
              width: '100%',
              zIndex: 10,
              gap: '24px',
            },
            children: [
              // Real Rasterized BoringAvatar Image with Ring
              {
                type: 'div',
                props: {
                  style: {
                    width: '160px',
                    height: '160px',
                    borderRadius: '80px',
                    overflow: 'hidden',
                    border: '4px solid rgba(255, 255, 255, 0.15)',
                    boxShadow: '0 12px 36px rgba(0, 0, 0, 0.7), 0 0 24px rgba(229, 32, 47, 0.3)',
                    display: 'flex',
                  },
                  children: {
                    type: 'img',
                    props: {
                      src: avatarPngBase64,
                      width: 160,
                      height: 160,
                    },
                  },
                },
              },

              // Handle and Tier Name (No @ and No Monospace)
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '8px',
                  },
                  children: [
                    {
                      type: 'span',
                      props: {
                        style: {
                          fontSize: config.width < 1100 ? '48px' : '56px',
                          fontWeight: 800,
                          fontFamily: 'Space Grotesk',
                          color: '#FFFFFF',
                          letterSpacing: '-0.02em',
                        },
                        children: cleanHandle,
                      },
                    },
                    {
                      type: 'span',
                      props: {
                        style: {
                          fontSize: '16px',
                          fontWeight: 600,
                          color: '#8E8E9A',
                          backgroundColor: 'rgba(255, 255, 255, 0.04)',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          padding: '4px 14px',
                          borderRadius: '12px',
                          fontFamily: 'Inter',
                        },
                        children: tier,
                      },
                    },
                  ],
                },
              },

              // 3 Stat Tiles Grid
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '16px',
                    width: '100%',
                    maxWidth: '640px',
                    marginTop: '8px',
                  },
                  children: [
                    // Tile 1: Karma
                    {
                      type: 'div',
                      props: {
                        style: {
                          flex: 1,
                          padding: '18px 12px',
                          borderRadius: '18px',
                          backgroundColor: 'rgba(255, 255, 255, 0.03)',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '4px',
                        },
                        children: [
                          {
                            type: 'span',
                            props: {
                              style: {
                                fontSize: '32px',
                                fontWeight: 800,
                                fontFamily: 'Space Grotesk',
                                color: '#FFFFFF',
                              },
                              children: String(options.karma ?? 0),
                            },
                          },
                          {
                            type: 'span',
                            props: {
                              style: {
                                fontSize: '13px',
                                fontWeight: 500,
                                color: '#8E8E9A',
                                fontFamily: 'Inter',
                              },
                              children: 'Karma',
                            },
                          },
                        ],
                      },
                    },

                    // Tile 2: Days Active
                    {
                      type: 'div',
                      props: {
                        style: {
                          flex: 1,
                          padding: '18px 12px',
                          borderRadius: '18px',
                          backgroundColor: 'rgba(255, 255, 255, 0.03)',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '4px',
                        },
                        children: [
                          {
                            type: 'span',
                            props: {
                              style: {
                                fontSize: '32px',
                                fontWeight: 800,
                                fontFamily: 'Space Grotesk',
                                color: '#FFFFFF',
                              },
                              children: String(options.daysActive ?? 1),
                            },
                          },
                          {
                            type: 'span',
                            props: {
                              style: {
                                fontSize: '13px',
                                fontWeight: 500,
                                color: '#8E8E9A',
                                fontFamily: 'Inter',
                              },
                              children: 'Days',
                            },
                          },
                        ],
                      },
                    },

                    // Tile 3: Streak
                    {
                      type: 'div',
                      props: {
                        style: {
                          flex: 1,
                          padding: '18px 12px',
                          borderRadius: '18px',
                          backgroundColor: 'rgba(255, 255, 255, 0.03)',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '4px',
                        },
                        children: [
                          {
                            type: 'span',
                            props: {
                              style: {
                                fontSize: '32px',
                                fontWeight: 800,
                                fontFamily: 'Space Grotesk',
                                color: '#FFFFFF',
                              },
                              children: `${options.streak ?? 1}d`,
                            },
                          },
                          {
                            type: 'span',
                            props: {
                              style: {
                                fontSize: '13px',
                                fontWeight: 500,
                                color: '#8E8E9A',
                                fontFamily: 'Inter',
                              },
                              children: 'Streak',
                            },
                          },
                        ],
                      },
                    },
                  ],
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
                        children: 'On',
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
