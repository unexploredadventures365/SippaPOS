"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { currency } from "@/lib/types";
import type { Order, OrderStatus } from "@/lib/types";

const STATUS_TONE: Record<OrderStatus, string> = {
  pending: "bg-amber/15 text-amber-dark",
  accepted: "bg-sage/15 text-sage-dark",
  completed: "bg-sage/25 text-sage-dark",
  rejected: "bg-rust/15 text-rust",
};

export default function OrdersTab() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false })
      .limit(50);
    setOrders((data ?? []) as Order[]);
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    const channel = supabase
      .channel("admin-orders-history")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (loading) return <p className="text-ink-soft text-sm">Loading orders…</p>;

  return (
    <div className="bg-paper-card border border-line rounded-xl overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-ink-soft border-b border-line">
            <th className="px-4 py-3">Token</th>
            <th className="px-4 py-3">Items</th>
            <th className="px-4 py-3">Total</th>
            <th className="px-4 py-3">Payment</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Time</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} className="border-b border-line last:border-0 align-top">
              <td className="px-4 py-2 font-mono font-semibold">#{o.token_number}</td>
              <td className="px-4 py-2 text-ink-soft">
                {o.order_items?.map((it) => `${it.qty}× ${it.item_name}`).join(", ")}
              </td>
              <td className="px-4 py-2 font-mono">{currency(o.total_amount)}</td>
              <td className="px-4 py-2 uppercase text-xs text-ink-soft">{o.payment_method ?? "—"}</td>
              <td className="px-4 py-2">
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${STATUS_TONE[o.status]}`}>
                  {o.status}
                </span>
              </td>
              <td className="px-4 py-2 text-ink-soft text-xs">
                {new Date(o.created_at).toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {orders.length === 0 && <p className="text-sm text-ink-soft p-4">No orders yet.</p>}
    </div>
  );
}
