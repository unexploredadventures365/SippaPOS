export type OrderStatus = "pending" | "accepted" | "rejected" | "completed";
export type PaymentMethod = "cash" | "card" | "upi";
export type StaffRole = "admin" | "billing";

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  is_available: boolean;
  image_url: string | null;
}

export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  stock_qty: number;
  low_stock_threshold: number;
  cost_per_unit: number;
}

export interface RecipeItem {
  id: string;
  menu_item_id: string;
  ingredient_id: string;
  qty_required: number;
}

export interface OrderItem {
  id: string;
  order_id: string;
  menu_item_id: string | null;
  item_name: string;
  unit_price: number;
  qty: number;
}

export interface Order {
  id: string;
  token_number: number;
  status: OrderStatus;
  customer_note: string | null;
  total_amount: number;
  payment_method: PaymentMethod | null;
  rejected_reason: string | null;
  created_at: string;
  accepted_at: string | null;
  paid_at: string | null;
  order_items?: OrderItem[];
}

export interface Profile {
  id: string;
  full_name: string;
  role: StaffRole;
}

export function currency(n: number): string {
  return `\u20b9${n.toFixed(2)}`;
}
