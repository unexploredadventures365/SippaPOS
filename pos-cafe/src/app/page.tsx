import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-3xl w-full text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-amber-dark font-semibold mb-3">
          The Daily Grind
        </p>
        <h1 className="font-display text-4xl md:text-5xl font-semibold text-coffee-dark mb-4">
          Cafe POS
        </h1>
        <p className="text-ink-soft mb-12">
          Pick a portal to continue.
        </p>
        <div className="grid sm:grid-cols-3 gap-5 text-left">
          <PortalCard
            href="/order"
            title="Order"
            desc="Customer QR menu — browse and place a takeaway order."
            tone="amber"
          />
          <PortalCard
            href="/billing"
            title="Billing"
            desc="Accept or reject incoming orders and collect payment."
            tone="sage"
          />
          <PortalCard
            href="/admin"
            title="Admin"
            desc="Daily reports, inventory, profit %, and menu management."
            tone="coffee"
          />
        </div>
      </div>
    </main>
  );
}

function PortalCard({
  href,
  title,
  desc,
  tone,
}: {
  href: string;
  title: string;
  desc: string;
  tone: "amber" | "sage" | "coffee";
}) {
  const toneMap = {
    amber: "border-amber/40 hover:border-amber",
    sage: "border-sage/40 hover:border-sage",
    coffee: "border-coffee/40 hover:border-coffee",
  };
  return (
    <Link
      href={href}
      className={`block bg-paper-card rounded-2xl border p-6 shadow-sm transition ${toneMap[tone]}`}
    >
      <h2 className="font-display text-xl font-semibold text-coffee-dark mb-2">{title}</h2>
      <p className="text-sm text-ink-soft">{desc}</p>
    </Link>
  );
}
