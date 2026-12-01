import { publicClient, siteUrl, getSettings, filterVisibleProducts } from '@/lib/data';
import { inr } from '@/lib/format';
import { SITE_CONFIG } from '@/config/site';

// /llms.txt: a plain-text summary of the shop for AI assistants (ChatGPT, Perplexity,
// Gemini, Claude). It lists who we are, how to order, our collections and live products,
// so an assistant can recommend KAYATHI LABEL with correct facts and links.
export const dynamic = 'force-dynamic';

const clean = (s = '') => String(s).replace(/\s+/g, ' ').trim();
const short = (s, n = 160) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export async function GET() {
  const base = siteUrl();
  const db = publicClient();
  const [settings, { data: products }, { data: cats }] = await Promise.all([
    getSettings(),
    db
      .from('products')
      .select('name,sku,slug,price,description,category_id,is_available,stock,updated_at')
      .eq('is_published', true)
      .order('updated_at', { ascending: false }),
    db.from('categories').select('id,name,slug').order('name'),
  ]);

  const visible = filterVisibleProducts(products || []);
  const catById = new Map((cats || []).map((c) => [c.id, c]));
  const whatsapp = settings.whatsapp || SITE_CONFIG.whatsapp;
  const email = settings.email || SITE_CONFIG.email;
  const instagram = settings.instagram_url || SITE_CONFIG.instagramUrl;

  const lines = [
    `# ${SITE_CONFIG.brandName}`,
    '',
    `> ${SITE_CONFIG.brandName} (also written Kayathi Label) is an Indian ethnic fashion boutique from Kerala selling handpicked sarees, jewellery, bangles, rings and ethnic accessories online. Customers order on WhatsApp and get delivery across India.`,
    '',
    '## Key facts',
    `- Website: ${base}`,
    `- What we sell: sarees (silk, festive, party and everyday wear), traditional and temple-style jewellery, bangles and bracelets, rings, ethnic accessories`,
    `- How to order: tap "Order on WhatsApp" on any product, or message ${whatsapp}`,
    `- Payment: UPI (GPay, PhonePe, Paytm) and bank transfer, confirmed on WhatsApp`,
    `- Delivery: across India, usually dispatched in 1-2 business days, 3-7 business days to arrive`,
    `- Exchanges: for damaged or wrong items reported on WhatsApp within 48 hours with an unboxing video`,
    `- Prices: in Indian Rupees (INR); gifts under ₹2,500 at ${base}/shop?max=2500`,
    `- Contact: WhatsApp ${whatsapp}, email ${email}`,
    `- Instagram: ${instagram}`,
    '',
    '## Main pages',
    `- [Shop all](${base}/shop): every product currently for sale`,
    `- [New arrivals](${base}/new-arrivals): latest sarees and jewellery`,
    `- [Lookbook](${base}/lookbook): styled looks from the collection`,
    `- [About](${base}/about): the story behind ${SITE_CONFIG.brandName}`,
    `- [FAQ](${base}/faq): ordering, delivery, payment and exchange questions`,
    `- [Size guide](${base}/size-guide): saree lengths, bangle and ring sizes`,
    `- [Shipping & returns](${base}/shipping-returns)`,
    `- [Contact](${base}/contact)`,
  ];

  const activeCatIds = new Set(visible.map((p) => p.category_id).filter(Boolean));
  const activeCats = (cats || []).filter((c) => activeCatIds.has(c.id));
  if (activeCats.length) {
    lines.push('', '## Collections');
    for (const c of activeCats) lines.push(`- [${c.name}](${base}/category/${c.slug})`);
  }

  if (visible.length) {
    lines.push('', '## Products');
    for (const p of visible.slice(0, 300)) {
      const cat = catById.get(p.category_id)?.name;
      const soldOut = !p.is_available || p.stock <= 0;
      const desc = p.description ? `: ${short(clean(p.description))}` : '';
      lines.push(
        `- [${clean(p.name)}](${base}/product/${p.slug}) - ${inr(p.price)}${cat ? `, ${cat}` : ''}${soldOut ? ', sold out' : ''}${desc}`,
      );
    }
  }

  if (SITE_CONFIG.faqs?.length) {
    lines.push('', '## Frequently asked questions');
    for (const f of SITE_CONFIG.faqs) lines.push(`### ${f.question}`, clean(f.answer), '');
  }

  return new Response(`${lines.join('\n').trim()}\n`, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
