import { supabaseBrowser } from '@/lib/supabase/client';
import { getCombinedAddress, normalizeIndianPhone } from '@/lib/delivery';

// Short order number shown to the customer in WhatsApp and to the owner in Admin > Orders.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I, easy to read out
export function makeOrderCode() {
  let out = '';
  try {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    bytes.forEach((b) => { out += ALPHABET[b % ALPHABET.length]; });
  } catch {
    for (let i = 0; i < 6; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return `KL-${out}`;
}

const cut = (v, n) => String(v || '').trim().slice(0, n);

// Saves the order for the owner's Orders page. Never blocks WhatsApp:
// if saving fails (no internet, table not created yet) the customer still orders on WhatsApp.
// Sending the same order_code twice is ignored by the database (unique), so double taps make one order.
export function saveOrder({ code, source, items, total, delivery }) {
  if (!code || !items?.length) return;
  const d = delivery || {};
  const row = {
    order_code: code,
    source,
    customer_name: cut(d.name, 120),
    phone: cut(normalizeIndianPhone(d.phone), 20),
    alt_phone: cut(d.altPhone ? normalizeIndianPhone(d.altPhone) : '', 20),
    address: cut(getCombinedAddress(d), 500),
    pin: cut(d.pin, 10),
    city: cut(d.city, 100),
    district: cut(d.district, 100),
    state: cut(d.state, 100),
    notes: cut(d.notes, 1000),
    items: items.slice(0, 50).map((it) => ({
      name: cut(it.name, 200),
      sku: cut(it.sku, 80),
      slug: cut(it.slug, 200),
      size: cut(it.size, 40),
      colour: cut(it.colour, 60),
      qty: Math.max(1, Number(it.qty) || 1),
      price: Math.max(0, Number(it.price) || 0),
    })),
    total: Math.max(0, Number(total) || 0),
  };
  try {
    supabaseBrowser().from('orders').insert(row).then(() => {}, () => {});
  } catch {
    /* ignore */
  }
}
