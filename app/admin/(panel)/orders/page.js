'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { useToast } from '@/components/admin/Toast';
import { inr } from '@/lib/format';

const STATUSES = [
  { key: 'new', label: 'New', cls: 'bg-gold/30 text-burgundy' },
  { key: 'confirmed', label: 'Confirmed', cls: 'bg-blue-100 text-blue-900' },
  { key: 'shipped', label: 'Shipped', cls: 'bg-purple-100 text-purple-900' },
  { key: 'delivered', label: 'Delivered', cls: 'bg-green-100 text-green-900' },
  { key: 'cancelled', label: 'Cancelled', cls: 'bg-espresso/10 text-espresso/70' },
];
const STATUS = Object.fromEntries(STATUSES.map((s) => [s.key, s]));

const fmtTime = (t) =>
  new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

const waTo = (phone, text) => `https://wa.me/91${String(phone || '').replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(text)}`;

function OrderCard({ o, onStatus, onNote, onDelete, busy }) {
  const [note, setNote] = useState(o.admin_note || '');
  useEffect(() => setNote(o.admin_note || ''), [o.admin_note]);
  const s = STATUS[o.status] || STATUS.new;
  const place = [o.city, o.district, o.state].filter(Boolean).join(', ');
  const items = Array.isArray(o.items) ? o.items : [];

  return (
    <li className="border border-espresso/15 bg-white p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-serif text-2xl text-burgundy">{o.customer_name}</p>
          <p className="text-xs text-espresso/60">
            <span className="tracking-wider">{o.order_code}</span> · {fmtTime(o.created_at)}
            {o.source === 'product' ? ' · from product page' : ''}
          </p>
        </div>
        <span className={`shrink-0 px-2.5 py-1 text-xs font-medium ${s.cls}`}>{s.label}</span>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="space-y-1 text-sm">
          <p>
            <a href={`tel:+91${String(o.phone).slice(-10)}`} className="text-burgundy underline underline-offset-4">+91 {o.phone}</a>
            {' · '}
            <a href={waTo(o.phone, `Hello ${o.customer_name}, this is KAYATHI LABEL about your order ${o.order_code}.`)} target="_blank" rel="noopener noreferrer" className="text-[#1F7A4C] underline underline-offset-4">WhatsApp</a>
          </p>
          {o.alt_phone ? <p className="text-espresso/75">Alternate: +91 {o.alt_phone}</p> : null}
          <p className="text-espresso/85">{o.address}</p>
          <p className="text-espresso/85">{place}{o.pin ? ` - ${o.pin}` : ''}</p>
          {o.notes ? <p className="italic text-espresso/70">Customer note: {o.notes}</p> : null}
        </div>

        <div className="text-sm">
          <ul className="divide-y divide-espresso/10">
            {items.map((it, i) => (
              <li key={i} className="flex justify-between gap-3 py-1.5">
                <span className="min-w-0">
                  {it.slug ? (
                    <a href={`/product/${it.slug}`} target="_blank" rel="noopener noreferrer" className="hover:underline">{it.name}</a>
                  ) : it.name}
                  <span className="block text-xs text-espresso/60">
                    {[it.colour, it.size && `Size ${it.size}`, it.sku && `SKU ${it.sku}`].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{it.qty} × {inr(it.price)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 flex justify-between border-t border-espresso/20 pt-2 font-medium">
            <span>Total</span><span className="tabular-nums">{inr(o.total)}</span>
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-espresso/10 pt-4">
        <label className="min-w-[10rem]">
          <span className="label">Status</span>
          <select className="field" value={o.status} disabled={busy} onChange={(e) => onStatus(o, e.target.value)}>
            {STATUSES.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
          </select>
        </label>
        <label className="min-w-0 flex-1">
          <span className="label">Your note (tracking number etc.)</span>
          <input
            className="field"
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => note !== (o.admin_note || '') && onNote(o, note)}
          />
        </label>
        <button type="button" onClick={() => onDelete(o)} disabled={busy} className="px-2 py-2.5 text-sm text-red-800 underline-offset-4 hover:underline">
          Delete
        </button>
      </div>
    </li>
  );
}

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState('new');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [toast, notify] = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    const { data, error } = await supabaseBrowser()
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);
    setLoading(false);
    if (error) {
      setErr(
        /orders|schema cache|does not exist/i.test(error.message)
          ? 'Orders are not switched on yet. Run supabase/migrations/20261130_orders.sql once in Supabase > SQL Editor.'
          : error.message || 'Could not load orders.'
      );
      return;
    }
    setOrders(data || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => {
    const c = { all: orders?.length || 0 };
    STATUSES.forEach((s) => { c[s.key] = 0; });
    (orders || []).forEach((o) => { c[o.status] = (c[o.status] || 0) + 1; });
    return c;
  }, [orders]);

  async function update(o, patch, okMsg) {
    setBusyId(o.id);
    const { error } = await supabaseBrowser().from('orders').update(patch).eq('id', o.id);
    setBusyId(null);
    if (error) return notify(error.message, 'error');
    setOrders((list) => list.map((x) => (x.id === o.id ? { ...x, ...patch } : x)));
    notify(okMsg);
  }

  async function remove(o) {
    if (!window.confirm(`Delete order ${o.order_code} from ${o.customer_name}? This cannot be undone.`)) return;
    setBusyId(o.id);
    const { error } = await supabaseBrowser().from('orders').delete().eq('id', o.id);
    setBusyId(null);
    if (error) return notify(error.message, 'error');
    setOrders((list) => list.filter((x) => x.id !== o.id));
    notify('Order deleted');
  }

  if (err) return <p role="alert" className="max-w-xl text-red-800">{err}</p>;
  if (!orders) return <p className="text-espresso/70">Loading…</p>;

  const shown = filter === 'all' ? orders : orders.filter((o) => o.status === filter);
  const tabs = [...STATUSES, { key: 'all', label: 'All' }];

  return (
    <div className="max-w-5xl space-y-6">
      {toast}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-4xl">Orders</h1>
          <p className="text-sm text-espresso/65">
            Every order a customer sends from the website. A customer may still not tap Send in WhatsApp, so confirm on WhatsApp before packing.
          </p>
        </div>
        <button type="button" onClick={load} disabled={loading} className="btn btn-primary">{loading ? 'Refreshing…' : 'Refresh'}</button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={filter === t.key}
            onClick={() => setFilter(t.key)}
            className={`border px-4 py-2 text-sm ${filter === t.key ? 'border-burgundy bg-burgundy text-ivory' : 'border-espresso/25 bg-white hover:border-burgundy'}`}
          >
            {t.label} <span className="tabular-nums opacity-75">({counts[t.key] || 0})</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="text-sm text-espresso/70">
          {orders.length === 0 ? 'No orders yet. They will appear here when a customer orders from the website.' : 'No orders here.'}
        </p>
      ) : (
        <ul className="space-y-4">
          {shown.map((o) => (
            <OrderCard
              key={o.id}
              o={o}
              busy={busyId === o.id}
              onStatus={(x, status) => update(x, { status }, `Marked ${STATUS[status].label}`)}
              onNote={(x, admin_note) => update(x, { admin_note }, 'Note saved')}
              onDelete={remove}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
