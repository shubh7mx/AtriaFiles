# SEO Launch & Crawler Indexing Checklist

Follow these steps when deploying AtriaFiles to production:

---

## 1. Google Search Console & Bing Webmaster Verification
1. Add DNS TXT record or set environment variable:
   ```env
   GOOGLE_SITE_VERIFICATION=your-google-verification-code
   BING_SITE_VERIFICATION=your-bing-verification-code
   ```
2. Submit the sitemap in Google Search Console:
   - Sitemap URL: `https://atriafiles.social/sitemap.xml`
3. Request indexing for `https://atriafiles.social/` using the URL Inspection tool.

---

## 2. Crawler direct testing
- Check `https://atriafiles.social/robots.txt`
- Verify `https://atriafiles.social/.well-known/security.txt`
- Verify `https://atriafiles.social/llms.txt`

---

## 3. Social Share Previews
Test Open Graph rich embeds on WhatsApp, Telegram, Twitter/X, and Discord:
- Title: `AtriaFiles – Anonymous community for students`
- Image: 1200x630 branded OG card with dark near-black background and red ambient glow.
