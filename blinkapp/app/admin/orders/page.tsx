import { getAdminUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { findCatalogItem } from "@/lib/catalog-service";
import { withPageState } from "@/lib/database-state";
import { OrderCard } from "@/components/order/OrderCard";
import { listOrders } from "@/lib/order-service";

export const dynamic = "force-dynamic";

async function AdminOrdersPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (!await getAdminUser()) redirect("/login?next=/admin");
  const { error } = await searchParams;
  const orders = listOrders();

  return (
    <main className="page">
      <h1>Orders</h1>
      <p className="lede">
        Approved gifts move here after budget reservation and successful payment.
      </p>
      {error ? (
        <section className="card soft setup-banner" role="alert">
          <h2>Fulfilment blocked</h2>
          <p className="muted">{error}</p>
        </section>
      ) : null}
      <div className="grid">
        {orders.length ? orders.map((order) => <OrderCard key={order.id} order={order} item={findCatalogItem(order.itemId)} admin />) : <p className="muted">No orders yet. Approve a decision first.</p>}
      </div>
    </main>
  );
}

export default withPageState(AdminOrdersPage);
