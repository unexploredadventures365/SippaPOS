"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import type { Ingredient, MenuItem, RecipeItem } from "@/lib/types";

export default function MenuTab() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [newItem, setNewItem] = useState({ name: "", category: "General", price: "0" });
  const [addError, setAddError] = useState<string | null>(null);

  async function load() {
    const [{ data: menu }, { data: ing }] = await Promise.all([
      supabase.from("menu_items").select("*").order("category").order("name"),
      supabase.from("ingredients").select("*").order("name"),
    ]);
    setItems((menu ?? []) as MenuItem[]);
    setIngredients((ing ?? []) as Ingredient[]);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  async function toggleAvailability(item: MenuItem) {
    await supabase.from("menu_items").update({ is_available: !item.is_available }).eq("id", item.id);
     
    load();
  }

  async function updatePrice(item: MenuItem, price: number) {
    await supabase.from("menu_items").update({ price }).eq("id", item.id);
     
    load();
  }

  async function addItem() {
    setAddError(null);
    if (!newItem.name.trim()) {
      setAddError("Name is required.");
      return;
    }
    const { error } = await supabase.from("menu_items").insert({
      name: newItem.name.trim(),
      category: newItem.category.trim() || "General",
      price: Number(newItem.price),
    });
    if (error) {
      setAddError(error.message);
      return;
    }
    setNewItem({ name: "", category: "General", price: "0" });
     
    load();
  }

  return (
    <div className="space-y-6">
      <div className="bg-paper-card border border-line rounded-xl p-4">
        <h2 className="font-display text-lg font-semibold text-coffee mb-3">Add menu item</h2>
        <div className="grid sm:grid-cols-4 gap-2">
          <input
            placeholder="Name"
            value={newItem.name}
            onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
            className="rounded-lg border border-line px-3 py-2 text-sm sm:col-span-2"
          />
          <input
            placeholder="Category"
            value={newItem.category}
            onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
            className="rounded-lg border border-line px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Price"
            value={newItem.price}
            onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
            className="rounded-lg border border-line px-3 py-2 text-sm"
          />
        </div>
        {addError && <p className="text-sm text-rust mt-2">{addError}</p>}
        <button
          onClick={addItem}
          className="mt-3 rounded-lg bg-coffee text-white text-sm font-semibold px-4 py-2 hover:bg-coffee-dark"
        >
          Add item
        </button>
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.id} className="bg-paper-card border border-line rounded-xl p-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="font-medium text-ink">{item.name}</p>
                <p className="text-xs text-ink-soft">{item.category}</p>
              </div>
              <div className="flex items-center gap-3">
                <label className="text-xs text-ink-soft font-mono">₹</label>
                <input
                  type="number"
                  defaultValue={item.price}
                  onBlur={(e) => updatePrice(item, Number(e.target.value))}
                  className="w-20 rounded border border-line px-2 py-1 text-sm font-mono"
                />
                <button
                  onClick={() => toggleAvailability(item)}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-lg ${
                    item.is_available
                      ? "bg-sage/15 text-sage-dark"
                      : "bg-rust/15 text-rust"
                  }`}
                >
                  {item.is_available ? "Available" : "Hidden"}
                </button>
                <button
                  onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-line text-coffee-dark hover:bg-paper"
                >
                  {expandedId === item.id ? "Close recipe" : "Edit recipe"}
                </button>
              </div>
            </div>
            {expandedId === item.id && (
              <RecipeEditor menuItem={item} ingredients={ingredients} onChange={load} />
            )}
          </div>
        ))}
        {items.length === 0 && <p className="text-sm text-ink-soft">No menu items yet — add one above.</p>}
      </div>
    </div>
  );
}

function RecipeEditor({
  menuItem,
  ingredients,
  onChange,
}: {
  menuItem: MenuItem;
  ingredients: Ingredient[];
  onChange: () => void;
}) {
  const [recipes, setRecipes] = useState<RecipeItem[]>([]);
  const [ingredientId, setIngredientId] = useState(ingredients[0]?.id ?? "");
  const [qty, setQty] = useState("0");

  async function load() {
    const { data } = await supabase.from("recipe_items").select("*").eq("menu_item_id", menuItem.id);
    setRecipes((data ?? []) as RecipeItem[]);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuItem.id]);

  async function addLine() {
    if (!ingredientId || Number(qty) <= 0) return;
    await supabase.from("recipe_items").upsert(
      { menu_item_id: menuItem.id, ingredient_id: ingredientId, qty_required: Number(qty) },
      { onConflict: "menu_item_id,ingredient_id" }
    );
    setQty("0");
     
    load();
    onChange();
  }

  async function removeLine(id: string) {
    await supabase.from("recipe_items").delete().eq("id", id);
     
    load();
    onChange();
  }

  return (
    <div className="mt-4 pt-4 border-t border-line">
      <p className="text-xs uppercase tracking-wide text-ink-soft mb-2">Recipe (ingredients consumed per order)</p>
      <ul className="space-y-1 mb-3">
        {recipes.map((r) => {
          const ing = ingredients.find((i) => i.id === r.ingredient_id);
          return (
            <li key={r.id} className="flex items-center justify-between text-sm">
              <span>
                {ing?.name ?? "Unknown"} — {r.qty_required} {ing?.unit}
              </span>
              <button onClick={() => removeLine(r.id)} className="text-xs text-rust hover:underline">
                Remove
              </button>
            </li>
          );
        })}
        {recipes.length === 0 && <li className="text-sm text-ink-soft">No ingredients linked yet.</li>}
      </ul>
      <div className="flex flex-wrap gap-2 items-center">
        <select
          value={ingredientId}
          onChange={(e) => setIngredientId(e.target.value)}
          className="rounded-lg border border-line px-2 py-1.5 text-sm"
        >
          {ingredients.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name} ({i.unit})
            </option>
          ))}
        </select>
        <input
          type="number"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          placeholder="Qty per order"
          className="w-32 rounded-lg border border-line px-2 py-1.5 text-sm"
        />
        <button
          onClick={addLine}
          className="rounded-lg bg-sage text-white text-xs font-semibold px-3 py-1.5 hover:bg-sage-dark"
        >
          Add to recipe
        </button>
      </div>
    </div>
  );
}
