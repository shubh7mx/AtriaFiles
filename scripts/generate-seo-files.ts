import fs from 'node:fs';
import path from 'node:path';

/**
 * Public Crawler and Discovery File Generator
 * Generates:
 * 1. public/robots.txt (Allow-list style, AI training crawler blocks)
 * 2. public/sitemap.xml (Public canonical URLs only, zero dynamic user URLs)
 * 3. public/.well-known/security.txt (RFC 9116 with 180-day expiry)
 * 4. public/llms.txt (Advisory LLM discovery manifest)
 */

const SITE_URL = process.env.SITE_URL || 'https://atriafiles.social';
const SECURITY_EMAIL = process.env.SECURITY_CONTACT_EMAIL || 'security@atriafiles.social';
const ALLOW_AI_SEARCH = process.env.ALLOW_AI_SEARCH_CRAWLERS !== 'false';

// AI Training Crawlers to disallow globally
const AI_TRAINING_CRAWLERS = [
  'GPTBot',
  'ClaudeBot',
  'anthropic-ai',
  'CCBot',
  'Google-Extended',
  'Applebot-Extended',
  'PerplexityBot',
  'Bytespider',
  'meta-externalagent',
  'Amazonbot',
  'cohere-ai',
  'Diffbot',
  'ImagesiftBot',
];

const PUBLIC_ROUTES = [
  { path: '/', lastmod: '2026-10-01' },
  { path: '/rules', lastmod: '2026-10-01' },
  { path: '/terms', lastmod: '2026-10-01' },
  { path: '/privacy', lastmod: '2026-10-01' },
  { path: '/grievance', lastmod: '2026-10-01' },
  { path: '/security', lastmod: '2026-10-01' },
];

function generateRobotsTxt(): string {
  let content = `# Advisory crawler directives for AtriaFiles (https://atriafiles.social)
# Note: robots.txt is an advisory signal and not a security boundary.

User-agent: *
Allow: /$
Allow: /rules
Allow: /terms
Allow: /privacy
Allow: /grievance
Allow: /security
Allow: /assets/
Allow: /icons/
Allow: /og/
Allow: /favicon.ico
Allow: /manifest.webmanifest
Allow: /.well-known/security.txt
Allow: /sitemap.xml
Allow: /llms.txt
Disallow: /

`;

  // Block AI Training Crawlers
  for (const bot of AI_TRAINING_CRAWLERS) {
    content += `User-agent: ${bot}\nDisallow: /\n\n`;
  }

  // AI Search Crawlers handling
  if (ALLOW_AI_SEARCH) {
    content += `User-agent: OAI-SearchBot\nAllow: /\n\n`;
    content += `User-agent: Claude-SearchBot\nAllow: /\n\n`;
  }

  content += `Sitemap: ${SITE_URL}/sitemap.xml\n`;
  return content;
}

function generateSitemapXml(): string {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

  for (const r of PUBLIC_ROUTES) {
    xml += `  <url>\n`;
    xml += `    <loc>${SITE_URL}${r.path}</loc>\n`;
    xml += `    <lastmod>${r.lastmod}</lastmod>\n`;
    xml += `  </url>\n`;
  }

  xml += `</urlset>\n`;
  return xml;
}

function generateSecurityTxt(): string {
  // Expiry set to now + 180 days (RFC 9116)
  const expiresDate = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();

  return `Contact: mailto:${SECURITY_EMAIL}
Expires: ${expiresDate}
Preferred-Languages: en
Canonical: ${SITE_URL}/.well-known/security.txt
Policy: ${SITE_URL}/security
Acknowledgments: ${SITE_URL}/security#thanks
`;
}

function generateLlmsTxt(): string {
  return `# AtriaFiles LLMs Discovery Manifest
# Note: llms.txt is a community convention, not a security control.

> AtriaFiles is a student-run, moderated community platform for Atria students. It is an independent student project, not affiliated with any institution.

## Public Documentation
- ${SITE_URL}/ : Community overview and verification architecture
- ${SITE_URL}/rules : Community guidelines and safety charter
- ${SITE_URL}/terms : Terms of service and 18+ eligibility policy
- ${SITE_URL}/privacy : Data minimization charter and secret-key email hashing
- ${SITE_URL}/grievance : Statutory grievance redressal portal
- ${SITE_URL}/security : Vulnerability disclosure policy
`;
}

const PUBLIC_DIR = path.resolve(process.cwd(), 'apps/web/public');
const WELL_KNOWN_DIR = path.resolve(PUBLIC_DIR, '.well-known');

if (!fs.existsSync(WELL_KNOWN_DIR)) {
  fs.mkdirSync(WELL_KNOWN_DIR, { recursive: true });
}

fs.writeFileSync(path.join(PUBLIC_DIR, 'robots.txt'), generateRobotsTxt(), 'utf-8');
fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), generateSitemapXml(), 'utf-8');
fs.writeFileSync(path.join(WELL_KNOWN_DIR, 'security.txt'), generateSecurityTxt(), 'utf-8');
fs.writeFileSync(path.join(PUBLIC_DIR, 'llms.txt'), generateLlmsTxt(), 'utf-8');

console.log('✅ Generated robots.txt, sitemap.xml, /.well-known/security.txt, and llms.txt');
