# The Daily Grind — Cafe POS

A takeaway-only cafe POS with three portals:

- **`/order`** — Customer QR menu. No login. Browse the menu, place an order, get a ticket number, watch its status live.
- **`/billing`** — Staff login (`billing` or `admin` role). Live queue of new orders to accept/reject, then mark paid (Cash/Card/UPI).
- **`/admin`** — Staff login (`admin` role only). Today's revenue, ingredient cost, profit %, low-stock alerts, inventory editor, menu + recipe editor, and full order history.

Stock is **recipe-based**: each menu item is linked to the raw ingredients it consumes (e.g. Cappuccino → 18g coffee beans + 120ml milk). Accepting an order automatically deducts those ingredients from stock.

## 1. Create your Supabase project

1. Go to [supabase.com](https://supabase.com) → New project.
2. Open **SQL Editor** → paste the contents of `supabase/schema.sql` → Run.
   This creates all tables, security policies, the order-accept/reject/payment functions, realtime, and a sample menu so you can try it immediately.
3. Go to **Project Settings → API** and copy your **Project URL** and **anon public key**.

## 2. Configure the app

```bash
cp .env.local.example .env.local
```

Fill in:
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
```

## 3. Create your staff logins

Customers don't need accounts, but billing and admin staff do:

1. Supabase Dashboard → **Authentication → Users → Add user** (set an email + password for each staff member).
2. Copy the new user's UUID, then in the SQL Editor run, once per staff member:
   ```sql
   insert into public.profiles (id, full_name, role)
   values ('paste-user-uuid-here', 'Priya', 'admin');  -- or 'billing'
   ```

## 4. Run it

```bash
npm install
npm run dev
```

- `http://localhost:3000/order` — put this URL (or its production equivalent) behind a QR code for your counter/tables.
- `http://localhost:3000/billing` — sign in with a `billing` (or `admin`) account.
- `http://localhost:3000/admin` — sign in with an `admin` account.

## Deploying

This is a standard Next.js app — [Vercel](https://vercel.com) is the easiest host: import the repo, add the two env vars above, deploy. Any Node host works too (`npm run build && npm start`).

## How the numbers work

- **Profit %** on the Admin Overview tab = (today's revenue from paid orders − today's ingredient cost of those orders) ÷ revenue. Ingredient cost is calculated from each item's recipe × the ingredient's current `cost_per_unit`, so keep those costs updated in the Inventory tab as your supplier prices change.
- **Low stock alerts** trigger whenever an ingredient's `stock_qty` drops to or below its `low_stock_threshold` — edit both anytime in the Inventory tab.

## Notes on scope / things to harden before a public real-world launch

- The customer portal is intentionally open (no login) so anyone with the QR/link can place an order and check any order's status — normal for a counter-facing takeaway app, but if you want per-customer privacy later, add a lightweight session token to the order URL and tighten the `orders`/`order_items` RLS `select` policies to match it.
- Payment marking is a manual staff action (Cash/Card/UPI) as requested — there's no real payment gateway wired in.
- Ingredient cost in the profit calculation uses the *current* cost per unit, not a historical snapshot — fine for a small cafe, but note prices you change today also affect how past orders are costed if you re-run the report.
