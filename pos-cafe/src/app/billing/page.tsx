"use client";

import { useCallback, useEffect, useState } from "react";
import StaffGate from "@/components/StaffGate";
import { supabase } from "@/lib/supabaseClient";
import { currency } from "@/lib/types";
import type { Order, PaymentMethod } from "@/lib/types";

export default function BillingPage() {
  return (
    <StaffGate role={["billing", "admin"]} portalName="Billing" accent="sage">
      {({ fullName, signOut }) => <BillingBoard fullName={fullName} signOut={signOut} />}
    </StaffGate>
  );
}

function BillingBoard({ fullName, signOut }: { fullName: string; signOut: () => void }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .in("status", ["pending", "accepted"])
      .order("created_at", { ascending: true });
    if (!error && data) setOrders(data as Order[]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadOrders();
    const channel = supabase
      .channel("billing-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => loadOrders())
      .on("postgres_changes", { event: "*", schema: "public", table: "order_items" }, () => loadOrders())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadOrders]);

  async function accept(orderId: string) {
    setBusyId(orderId);
    setErrorMsg(null);
    const { error } = await supabase.rpc("accept_order", { p_order_id: orderId });
    if (error) setErrorMsg(error.message);
    setBusyId(null);
  }

  async function reject(orderId: string) {
    const reason = window.prompt("Reason for declining (optional)") || null;
    setBusyId(orderId);
    setErrorMsg(null);
    const { error } = await supabase.rpc("reject_order", { p_order_id: orderId, p_reason: reason });
    if (error) setErrorMsg(error.message);
    setBusyId(null);
  }

  async function markPaid(orderId: string, method: PaymentMethod) {
    setBusyId(orderId);
    setErrorMsg(null);
    const { error } = await supabase.rpc("mark_order_paid", { p_order_id: orderId, p_method: method });
    if (error) setErrorMsg(error.message);
    setBusyId(null);
  }

  const pending = orders.filter((o) => o.status === "pending");
  const accepted = orders.filter((o) => o.status === "accepted");

  return (
    <main className="min-h-screen px-4 py-6 md:px-8">
      <header className="flex items-center justify-between mb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-sage-dark font-semibold">Billing</p>
          <h1 className="font-display text-2xl font-semibold text-coffee-dark">Order Queue</h1>
        </div>
        <div className="text-right">
          <p className="text-sm text-ink-soft">{fullName}</p>
          <button onClick={signOut} className="text-xs text-rust hover:underline">
            Sign out
          </button>
        </div>
      </header>

      {errorMsg && <p className="text-sm text-rust mb-4">{errorMsg}</p>}

      <div className="grid md:grid-cols-2 gap-6">
        <section>
          <h2 className="font-display text-lg font-semibold text-coffee mb-3">
            New orders <span className="text-ink-soft font-body text-sm">({pending.length})</span>
          </h2>
          <div className="space-y-3">
            {pending.map((order) => (
              <div key={order.id} className="bg-paper-card border border-line rounded-xl p-4">
                <OrderSummary order={order} />
                <div className="flex gap-2 mt-3">
                  <button
                    disabled={busyId === order.id}
                    onClick={() => accept(order.id)}
                    className="flex-1 rounded-lg bg-sage text-white text-sm font-semibold py-2 hover:bg-sage-dark disabled:opacity-60"
                  >
                    Accept
                  </button>
                  <button
                    disabled={busyId === order.id}
                    onClick={() => reject(order.id)}
                    className="flex-1 rounded-lg border border-rust text-rust text-sm font-semibold py-2 hover:bg-rust hover:text-white disabled:opacity-60"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
            {pending.length === 0 && <EmptyNote text="No new orders right now." />}
          </div>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-coffee mb-3">
            Ready for payment <span className="text-ink-soft font-body text-sm">({accepted.length})</span>
          </h2>
          <div className="space-y-3">
            {accepted.map((order) => (
              <div key={order.id} className="bg-paper-card border border-line rounded-xl p-4">
                <OrderSummary order={order} />
                <div className="grid grid-cols-3 gap-2 mt-3">
                  {(["cash", "card", "upi"] as PaymentMethod[]).map((method) => (
                    <button
                      key={method}
                      disabled={busyId === order.id}
                      onClick={() => markPaid(order.id, method)}
                      className="rounded-lg bg-amber text-coffee-dark text-xs font-semibold py-2 uppercase tracking-wide hover:bg-amber-dark hover:text-white disabled:opacity-60"
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {accepted.length === 0 && <EmptyNote text="Nothing waiting on payment." />}
          </div>
        </section>
      </div>
    </main>
  );
}

function OrderSummary({ order }: { order: Order }) {
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2">
        <span className="font-mono text-2xl font-bold text-coffee-dark">#{order.token_number}</span>
        <span className="font-mono text-sm text-ink-soft">{currency(order.total_amount)}</span>
      </div>
      <ul className="text-sm text-ink-soft space-y-0.5 mb-1">
        {order.order_items?.map((it) => (
          <li key={it.id}>
            {it.qty}× {it.item_name}
          </li>
        ))}
      </ul>
      {order.customer_note && (
        <p className="text-xs italic text-ink-soft">Note: {order.customer_note}</p>
      )}
    </div>
  );
}

function EmptyNote({ text }: { text: string }) {
  return <p className="text-sm text-ink-soft border border-dashed border-line rounded-xl p-4 text-center">{text}</p>;
}
