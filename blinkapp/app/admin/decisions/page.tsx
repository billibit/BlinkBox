import { getLatestBudget, getRemainingBudget } from "@/lib/budget-service";
import { getState } from "@/lib/mock-store";
import { getAdminUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { findCatalogItem } from "@/lib/catalog-service";
import { withPageState } from "@/lib/database-state";
import { DecisionCard } from "@/components/decision/DecisionCard";
import { listDecisions } from "@/lib/decision-service";
import { CalendarDays } from "lucide-react";

export const dynamic = "force-dynamic";

async function AdminDecisionsPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (!await getAdminUser()) redirect("/login?next=/admin");
  const { error } = await searchParams;
  const decisions = listDecisions();

  return (
    <main className="page">
      <h1>Decision review</h1>
      <p className="lede">
        Every AI gift must be approved here before budget reservation, PaymentIntent creation, or
        fulfilment.
      </p>
      <form action="/api/schedules/run" method="post" className="actions">
        <button type="submit">
          <CalendarDays size={18} strokeWidth={3} />
          Run due schedules
        </button>
      </form>
      {error ? (
        <section className="card soft setup-banner" role="alert">
          <h2>Approval blocked</h2>
          <p className="muted">{error}</p>
        </section>
      ) : null}
      <div className="grid section-band">
        {decisions.length ? (
          decisions.map((decision) => (
            <DecisionCard
              key={decision.id}
              decision={decision}
              item={findCatalogItem(decision.itemId)}
              recipient={getState().users.find(user => user.id === decision.userId)?.name ?? decision.userId}
              budgetStatus={getLatestBudget(decision.userId)?.status ?? "No budget"}
              remainingCents={getRemainingBudget(decision.userId)}
            />
          ))
        ) : (
          <section className="card sky">
            <h3>No decisions yet.</h3>
            <p className="muted">Run due schedules to make the next surprise candidate.</p>
          </section>
        )}
      </div>
    </main>
  );
}

export default withPageState(AdminDecisionsPage);
