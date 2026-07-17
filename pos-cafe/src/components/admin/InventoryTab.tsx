"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import type { Ingredient } from "@/lib/types";

export default function InventoryTab() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [newItem, setNewItem] = useState({ name: "", unit: "g", stock_qty: "0", low_stock_threshold: "0", cost_per_unit: "0" });
  const [addError, setAddError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const { data } = await supabase.from("ingredients").select("*").order("name");
    setIngredients((data ?? []) as Ingredient[]);
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  function updateLocal(id: string, patch: Partial<Ingredient>) {
    setIngredients((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  }

  async function save(ingredient: Ingredient) {
    setSavingId(ingredient.id);
    await supabase
      .from("ingredients")
      .update({
        stock_qty: ingredient.stock_qty,
        low_stock_threshold: ingredient.low_stock_threshold,
        cost_per_unit: ingredient.cost_per_unit,
        unit: ingredient.unit,
      })
      .eq("id", ingredient.id);
    setSavingId(null);
  }

  async function addIngredient() {
    setAddError(null);
    if (!newItem.name.trim()) {
      setAddError("Name is required.");
      return;
    }
    const { error } = await supabase.from("ingredients").insert({
      name: newItem.name.trim(),
      unit: newItem.unit,
      stock_qty: Number(newItem.stock_qty),
      low_stock_threshold: Number(newItem.low_stock_threshold),
      cost_per_unit: Number(newItem.cost_per_unit),
    });
    if (error) {
      setAddError(error.message);
      return;
    }
    setNewItem({ name: "", unit: "g", stock_qty: "0", low_stock_threshold: "0", cost_per_unit: "0" });
     
    load();
  }

  return (
    <div className="space-y-6">
      <div className="bg-paper-card border border-line rounded-xl p-4">
        <h2 className="font-display text-lg font-semibold text-coffee mb-3">Add ingredient</h2>
        <div className="grid sm:grid-cols-5 gap-2">
          <input
            placeholder="Name"
            value={newItem.name}
            onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
            className="rounded-lg border border-line px-3 py-2 text-sm sm:col-span-2"
          />
          <input
            placeholder="Unit (g, ml, pcs)"
            value={newItem.unit}
            onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })}
            className="rounded-lg border border-line px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Stock qty"
            value={newItem.stock_qty}
            onChange={(e) => setNewItem({ ...newItem, stock_qty: e.target.value })}
            className="rounded-lg border border-line px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Cost / unit"
            value={newItem.cost_per_unit}
            onChange={(e) => setNewItem({ ...newItem, cost_per_unit: e.target.value })}
            className="rounded-lg border border-line px-3 py-2 text-sm"
          />
        </div>
        {addError && <p className="text-sm text-rust mt-2">{addError}</p>}
        <button
          onClick={addIngredient}
          className="mt-3 rounded-lg bg-coffee text-white text-sm font-semibold px-4 py-2 hover:bg-coffee-dark"
        >
          Add ingredient
        </button>
      </div>

      <div className="bg-paper-card border border-line rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-ink-soft border-b border-line">
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Unit</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Low threshold</th>
              <th className="px-4 py-3">Cost / unit</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {ingredients.map((i) => (
              <tr key={i.id} className="border-b border-line last:border-0">
                <td className="px-4 py-2 font-medium">{i.name}</td>
                <td className="px-4 py-2 text-ink-soft">{i.unit}</td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    value={i.stock_qty}
                    onChange={(e) => updateLocal(i.id, { stock_qty: Number(e.target.value) })}
                    className="w-24 rounded border border-line px-2 py-1 font-mono"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    value={i.low_stock_threshold}
                    onChange={(e) => updateLocal(i.id, { low_stock_threshold: Number(e.target.value) })}
                    className="w-24 rounded border border-line px-2 py-1 font-mono"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    value={i.cost_per_unit}
                    onChange={(e) => updateLocal(i.id, { cost_per_unit: Number(e.target.value) })}
                    className="w-24 rounded border border-line px-2 py-1 font-mono"
                  />
                </td>
                <td className="px-4 py-2">
                  <button
                    disabled={savingId === i.id}
                    onClick={() => save(i)}
                    className="rounded-lg bg-sage text-white text-xs font-semibold px-3 py-1.5 hover:bg-sage-dark disabled:opacity-60"
                  >
                    {savingId === i.id ? "Saving…" : "Save"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && ingredients.length === 0 && (
          <p className="text-sm text-ink-soft p-4">No ingredients yet — add your first one above.</p>
        )}
      </div>
    </div>
  );
}
