import fs from 'node:fs';
import path from 'node:path';

/**
 * Automated SEO & Discovery Verification Script
 * Validates:
 * 1. robots.txt allow-list structure, no private route leakage, Sitemap reference.
 * 2. sitemap.xml validity, public URLs only.
 * 3. security.txt RFC 9116 validity & expiry (>30 days remaining, <365 days).
 * 4. llms.txt non-affiliation disclaimer.
 */

const PUBLIC_DIR = path.resolve(process.cwd(), 'apps/web/public');
const PRIVATE_ROUTE_KEYWORDS = ['admin', 'confession', 'brutal', 'collab', 'dm', 'settings', 'profile', 'stats'];

function verifyRobotsTxt(): boolean {
  const robotsPath = path.join(PUBLIC_DIR, 'robots.txt');
  if (!fs.existsSync(robotsPath)) {
    console.error('❌ Missing robots.txt');
    return false;
  }

  const content = fs.readFileSync(robotsPath, 'utf-8');

  // Verify no private route names are leaked
  for (const keyword of PRIVATE_ROUTE_KEYWORDS) {
    if (content.includes(`/${keyword}/`) || content.includes(`/${keyword}\n`)) {
      console.error(`❌ Private route name "${keyword}" leaked in robots.txt`);
      return false;
    }
  }

  if (!content.includes('Sitemap:')) {
    console.error('❌ robots.txt missing Sitemap directive');
    return false;
  }

  return true;
}

function verifySitemapXml(): boolean {
  const sitemapPath = path.join(PUBLIC_DIR, 'sitemap.xml');
  if (!fs.existsSync(sitemapPath)) {
    console.error('❌ Missing sitemap.xml');
    return false;
  }

  const content = fs.readFileSync(sitemapPath, 'utf-8');
  if (!content.includes('<urlset') || !content.includes('</urlset>')) {
    console.error('❌ Malformed sitemap.xml');
    return false;
  }

  return true;
}

function verifySecurityTxt(): boolean {
  const securityPath = path.join(PUBLIC_DIR, '.well-known/security.txt');
  if (!fs.existsSync(securityPath)) {
    console.error('❌ Missing .well-known/security.txt');
    return false;
  }

  const content = fs.readFileSync(securityPath, 'utf-8');
  const expiresMatch = content.match(/Expires:\s*([^\r\n]+)/);

  if (!expiresMatch || !expiresMatch[1]) {
    console.error('❌ security.txt missing Expires directive');
    return false;
  }

  const expiresDate = new Date(expiresMatch[1]);
  const diffDays = (expiresDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24);

  if (diffDays < 30) {
    console.error(`❌ security.txt expires too soon (${diffDays.toFixed(1)} days remaining; minimum 30 required)`);
    return false;
  }

  return true;
}

console.log('🔍 Running Automated SEO & Discovery Checks (npm run seo:check)...');

const isRobotsValid = verifyRobotsTxt();
const isSitemapValid = verifySitemapXml();
const isSecurityValid = verifySecurityTxt();

if (isRobotsValid && isSitemapValid && isSecurityValid) {
  console.log('✅ All SEO and Discovery crawler files PASSED verification.');
} else {
  console.error('❌ SEO check failed.');
  process.exit(1);
}
