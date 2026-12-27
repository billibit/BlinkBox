import { isProduction } from "@/lib/env";
import { getState } from "@/lib/mock-store";
import { isStorefrontOpen } from "@/lib/storefront-service";
import { withPageState } from "@/lib/database-state";
import { listCatalogItems } from "@/lib/catalog-service";
import { listDecisions } from "@/lib/decision-service";
import { listOrders } from "@/lib/order-service";
import { listSupportRequests } from "@/lib/support-service";
import { StatCard } from "@/components/ui/StatCard";

export const dynamic = "force-dynamic";

function AdminPage() {
  const open = isStorefrontOpen();
  const pending = listDecisions().filter((decision) => decision.status === "pending_admin_review");
  const manual = listOrders().filter((order) => order.status === "manual_fulfillment");

  return (
    <main className="page">
      <section className="hero-copy">
        <span className="tiny-note">Operations candy counter</span>
        <h1>Admin</h1>
        <p className="lede">
          Review AI gift picks, reserve budget, charge with PaymentIntents after approval,
          and record manual fulfilment.
        </p>
      </section>
      <section className="card stack">
        <h2>Storefront</h2>
        <p role="status"><strong>{open ? "Open" : "Closed"}</strong> · {isProduction ? "Production" : "Staging only"}</p>
        <p className="muted">Closing blocks new onboarding, payment setup, gift approvals and scheduling. Existing account support and payment reconciliation remain available.</p>
        <form action="/api/admin/storefront" method="post">
          <button type="submit" name="status" value={open ? "closed" : "open"} className={open ? "danger" : "button"}>{open ? "Close storefront" : "Open storefront"}</button>
        </form>
      </section>
      <section className="grid">
        <StatCard label="Pending decisions" value={String(pending.length)} tone="soft" />
        <StatCard label="Manual fulfilment" value={String(manual.length)} tone="mint" />
        <StatCard label="Catalog items" value={String(listCatalogItems().length)} tone="sunny" />
        <StatCard label="Support requests" value={String(listSupportRequests().length)} tone="sky" />
      </section>
      <section className="card stack"><h2>Notifications</h2><p>{getState().notifications.filter(note => note.status === "pending").length} pending emails</p><form method="post" action="/api/admin/notifications"><button type="submit">Send pending emails</button></form></section>
    </main>
  );
}

export default withPageState(AdminPage);
