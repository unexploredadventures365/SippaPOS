"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { currency } from "@/lib/types";
import type { Ingredient, Order } from "@/lib/types";

interface Stats {
  revenue: number;
  cost: number;
  profit: number;
  profitPct: number;
  completedCount: number;
  pendingCount: number;
  rejectedCount: number;
}

export default function OverviewTab() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [lowStock, setLowStock] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const { data: todaysOrders } = await supabase
      .from("orders")
      .select("*")
      .gte("created_at", startOfDay.toISOString());

    const orders = (todaysOrders ?? []) as Order[];
    const completed = orders.filter((o) => o.status === "completed");
    const revenue = completed.reduce((s, o) => s + o.total_amount, 0);

    let cost = 0;
    if (completed.length > 0) {
      const { data: costRows } = await supabase
        .from("order_costs")
        .select("order_id, ingredient_cost")
        .in(
          "order_id",
          completed.map((o) => o.id)
        );
      cost = (costRows ?? []).reduce((s, r) => s + Number(r.ingredient_cost), 0);
    }

    const profit = revenue - cost;
    setStats({
      revenue,
      cost,
      profit,
      profitPct: revenue > 0 ? (profit / revenue) * 100 : 0,
      completedCount: completed.length,
      pendingCount: orders.filter((o) => o.status === "pending").length,
      rejectedCount: orders.filter((o) => o.status === "rejected").length,
    });

    const { data: ingredients } = await supabase.from("ingredients").select("*");
    setLowStock(((ingredients ?? []) as Ingredient[]).filter((i) => i.stock_qty <= i.low_stock_threshold));
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    const channel = supabase
      .channel("admin-overview")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "ingredients" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  if (loading || !stats) return <p className="text-ink-soft text-sm">Loading today&apos;s numbers…</p>;

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Revenue today" value={currency(stats.revenue)} tone="coffee" />
        <StatCard label="Ingredient cost" value={currency(stats.cost)} tone="rust" />
        <StatCard
          label="Profit"
          value={`${currency(stats.profit)} (${stats.profitPct.toFixed(1)}%)`}
          tone="sage"
        />
        <StatCard
          label="Orders"
          value={`${stats.completedCount} paid · ${stats.pendingCount} pending · ${stats.rejectedCount} declined`}
          tone="amber"
          small
        />
      </div>

      <div>
        <h2 className="font-display text-lg font-semibold text-coffee mb-3">Low stock alerts</h2>
        {lowStock.length === 0 ? (
          <p className="text-sm text-ink-soft border border-dashed border-line rounded-xl p-4">
            Everything is stocked above threshold.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {lowStock.map((i) => (
              <div key={i.id} className="bg-paper-card border border-rust/40 rounded-xl p-4">
                <p className="font-medium text-ink">{i.name}</p>
                <p className="text-sm text-rust font-mono">
                  {i.stock_qty} {i.unit} left (threshold {i.low_stock_threshold} {i.unit})
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  tone,
  small,
}: {
  label: string;
  value: string;
  tone: "coffee" | "sage" | "amber" | "rust";
  small?: boolean;
}) {
  const toneMap = {
    coffee: "border-coffee/30 text-coffee-dark",
    sage: "border-sage/30 text-sage-dark",
    amber: "border-amber/30 text-amber-dark",
    rust: "border-rust/30 text-rust",
  };
  return (
    <div className={`bg-paper-card border rounded-xl p-4 ${toneMap[tone]}`}>
      <p className="text-xs uppercase tracking-wide text-ink-soft mb-1">{label}</p>
      <p className={`font-mono font-semibold ${small ? "text-sm" : "text-2xl"}`}>{value}</p>
    </div>
  );
}
