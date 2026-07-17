"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { currency } from "@/lib/types";
import type { MenuItem, Order, OrderStatus } from "@/lib/types";

type CartLine = { item: MenuItem; qty: number };

const STATUS_COPY: Record<OrderStatus, { label: string; tone: string; note: string }> = {
  pending: { label: "Waiting for confirmation", tone: "text-amber-dark", note: "The counter will accept your order shortly." },
  accepted: { label: "Being prepared", tone: "text-sage-dark", note: "Pay at the counter when you collect your order." },
  rejected: { label: "Order declined", tone: "text-rust", note: "Sorry — please check with the counter." },
  completed: { label: "Paid & complete", tone: "text-sage-dark", note: "Enjoy! Thanks for ordering." },
};

export default function OrderPage() {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<Record<string, CartLine>>({});
  const [note, setNote] = useState("");
  const [placing, setPlacing] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadMenu() {
      const { data, error } = await supabase
        .from("menu_items")
        .select("id, name, category, price, is_available, image_url")
        .eq("is_available", true)
        .order("category");
      if (!error && data) setMenu(data as MenuItem[]);
    }
    loadMenu();
  }, []);

  // Live-update the placed order's status (billing accept/reject/payment)
  useEffect(() => {
    if (!placedOrder) return;
    const channel = supabase
      .channel(`order-${placedOrder.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${placedOrder.id}` },
        (payload) => setPlacedOrder(payload.new as Order)
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [placedOrder?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const categories = useMemo(() => {
    const set = new Set(menu.map((m) => m.category));
    return Array.from(set);
  }, [menu]);

  const cartLines = Object.values(cart).filter((l) => l.qty > 0);
  const total = cartLines.reduce((sum, l) => sum + l.item.price * l.qty, 0);

  function addToCart(item: MenuItem) {
    setCart((prev) => {
      const existing = prev[item.id];
      return { ...prev, [item.id]: { item, qty: (existing?.qty ?? 0) + 1 } };
    });
  }

  function changeQty(itemId: string, delta: number) {
    setCart((prev) => {
      const existing = prev[itemId];
      if (!existing) return prev;
      const qty = Math.max(0, existing.qty + delta);
      return { ...prev, [itemId]: { ...existing, qty } };
    });
  }

  async function placeOrder() {
    if (cartLines.length === 0) return;
    setPlacing(true);
    setErrorMsg(null);
    try {
      const { data: order, error: orderErr } = await supabase
        .from("orders")
        .insert({ customer_note: note || null, total_amount: total })
        .select()
        .single();
      if (orderErr || !order) throw orderErr ?? new Error("Could not place order");

      const itemsPayload = cartLines.map((l) => ({
        order_id: order.id,
        menu_item_id: l.item.id,
        item_name: l.item.name,
        unit_price: l.item.price,
        qty: l.qty,
      }));
      const { error: itemsErr } = await supabase.from("order_items").insert(itemsPayload);
      if (itemsErr) throw itemsErr;

      setPlacedOrder(order as Order);
      setCart({});
      setNote("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setPlacing(false);
    }
  }

  if (placedOrder) {
    const statusInfo = STATUS_COPY[placedOrder.status];
    return (
      <main className="min-h-screen flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="bg-paper-card rounded-t-2xl ticket-edge border border-line border-b-0 px-6 pt-8 pb-6 text-center">
            <p className="text-xs uppercase tracking-[0.3em] text-ink-soft mb-2">Your ticket</p>
            <p className="font-mono text-6xl font-bold text-coffee-dark mb-3">
              #{placedOrder.token_number}
            </p>
            <p className={`text-sm font-semibold ${statusInfo.tone}`}>{statusInfo.label}</p>
          </div>
          <div className="perforation" />
          <div className="bg-paper-card rounded-b-2xl border border-line border-t-0 px-6 py-6">
            <p className="text-sm text-ink-soft text-center mb-4">{statusInfo.note}</p>
            <p className="text-xs text-ink-soft text-center">Total: <span className="font-mono font-semibold text-ink">{currency(placedOrder.total_amount)}</span></p>
            <button
              onClick={() => setPlacedOrder(null)}
              className="mt-6 w-full rounded-lg border border-line py-2.5 text-sm font-medium text-coffee-dark hover:bg-paper transition"
            >
              Place another order
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen pb-32">
      <header className="px-6 pt-10 pb-6 text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-amber-dark font-semibold mb-2">
          The Daily Grind
        </p>
        <h1 className="font-display text-3xl font-semibold text-coffee-dark">Takeaway Menu</h1>
      </header>

      <div className="max-w-2xl mx-auto px-4 space-y-8">
        {categories.map((cat) => (
          <section key={cat}>
            <h2 className="font-display text-lg font-semibold text-coffee mb-3">{cat}</h2>
            <div className="grid gap-3">
              {menu
                .filter((m) => m.category === cat)
                .map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between bg-paper-card border border-line rounded-xl px-4 py-3"
                  >
                    <div>
                      <p className="font-medium text-ink">{item.name}</p>
                      <p className="text-sm text-ink-soft font-mono">{currency(item.price)}</p>
                    </div>
                    {cart[item.id]?.qty ? (
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => changeQty(item.id, -1)}
                          className="w-8 h-8 rounded-full border border-line text-coffee-dark font-semibold hover:bg-paper"
                        >
                          −
                        </button>
                        <span className="w-5 text-center font-mono">{cart[item.id].qty}</span>
                        <button
                          onClick={() => changeQty(item.id, 1)}
                          className="w-8 h-8 rounded-full bg-coffee text-white font-semibold hover:bg-coffee-dark"
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => addToCart(item)}
                        className="rounded-lg bg-amber text-coffee-dark text-sm font-semibold px-4 py-2 hover:bg-amber-dark hover:text-white transition"
                      >
                        Add
                      </button>
                    )}
                  </div>
                ))}
            </div>
          </section>
        ))}
        {menu.length === 0 && (
          <p className="text-center text-ink-soft text-sm py-10">
            The menu isn&apos;t available right now — please check with the counter.
          </p>
        )}
      </div>

      {cartLines.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-paper-card border-t border-line px-4 py-4 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
          <div className="max-w-2xl mx-auto">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Any notes for the counter? (optional)"
              className="w-full mb-3 rounded-lg border border-line bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber"
            />
            {errorMsg && <p className="text-sm text-rust mb-2">{errorMsg}</p>}
            <button
              onClick={placeOrder}
              disabled={placing}
              className="w-full rounded-xl bg-sage text-white font-semibold py-3 hover:bg-sage-dark transition disabled:opacity-60 flex items-center justify-between px-5"
            >
              <span>{placing ? "Placing order…" : "Place order"}</span>
              <span className="font-mono">{currency(total)}</span>
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
