import { siteUrl } from '@/lib/data';

const PRIVATE = ['/admin', '/admin/', '/api/'];

// Search engines and AI assistants (ChatGPT, Perplexity, Gemini, Claude, Copilot) are all
// welcome to read the shop, so the brand can show up when people ask them for sarees or jewellery.
const AI_BOTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'Applebot-Extended',
  'Bingbot',
  'CCBot',
];

export default function robots() {
  const base = siteUrl();
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: PRIVATE },
      ...AI_BOTS.map((userAgent) => ({ userAgent, allow: '/', disallow: PRIVATE })),
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
