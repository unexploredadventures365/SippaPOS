"use client";

import { useState } from "react";
import StaffGate from "@/components/StaffGate";
import OverviewTab from "@/components/admin/OverviewTab";
import InventoryTab from "@/components/admin/InventoryTab";
import MenuTab from "@/components/admin/MenuTab";
import OrdersTab from "@/components/admin/OrdersTab";

const TABS = ["Overview", "Inventory", "Menu", "Orders"] as const;
type Tab = (typeof TABS)[number];

export default function AdminPage() {
  return (
    <StaffGate role="admin" portalName="Admin" accent="coffee">
      {({ fullName, signOut }) => <AdminDashboard fullName={fullName} signOut={signOut} />}
    </StaffGate>
  );
}

function AdminDashboard({ fullName, signOut }: { fullName: string; signOut: () => void }) {
  const [tab, setTab] = useState<Tab>("Overview");

  return (
    <main className="min-h-screen px-4 py-6 md:px-8">
      <header className="flex items-center justify-between mb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-coffee font-semibold">Admin</p>
          <h1 className="font-display text-2xl font-semibold text-coffee-dark">The Daily Grind</h1>
        </div>
        <div className="text-right">
          <p className="text-sm text-ink-soft">{fullName}</p>
          <button onClick={signOut} className="text-xs text-rust hover:underline">
            Sign out
          </button>
        </div>
      </header>

      <nav className="flex gap-1 mb-6 border-b border-line">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg -mb-px border-b-2 transition ${
              tab === t
                ? "border-coffee text-coffee-dark"
                : "border-transparent text-ink-soft hover:text-coffee"
            }`}
          >
            {t}
          </button>
        ))}
      </nav>

      {tab === "Overview" && <OverviewTab />}
      {tab === "Inventory" && <InventoryTab />}
      {tab === "Menu" && <MenuTab />}
      {tab === "Orders" && <OrdersTab />}
    </main>
  );
}
