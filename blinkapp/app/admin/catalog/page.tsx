import { getAdminUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import type { GiftItem } from "@/lib/types";
import { withPageState } from "@/lib/database-state";
import { listCatalogItems } from "@/lib/catalog-service";
import { currency } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/StatusBadge";

export const dynamic = "force-dynamic";

function CatalogForm({ item }: { item?: GiftItem }) {
  return <form className="card stack" method="post" action="/api/admin/catalog">
    <h3>{item ? `Edit ${item.name}` : "Add gift"}</h3>
    {item && <input type="hidden" name="id" value={item.id} />}
    <label>Name<input name="name" required defaultValue={item?.name} /></label>
    <label>Type<select name="type" defaultValue={item?.type ?? "physical"}><option value="physical">Physical</option><option value="digital">Digital</option></select></label>
    <label>Category<input name="category" required defaultValue={item?.category} /></label>
    <label>Mood tags<input name="moodTags" placeholder="Calm, playful" defaultValue={item?.moodTags.join(", ")} /></label>
    <label>Personality tags<input name="personalityTags" placeholder="Cozy, curious, bright" defaultValue={item?.personalityTags.join(", ")} /></label>
    <label>Price (USD)<input name="price" type="number" step="0.01" min="0.5" max="500" required defaultValue={item ? item.priceCents / 100 : undefined} /></label>
    <label>Available stock<input name="stock" type="number" min="0" required defaultValue={item?.stock ?? 0} /></label>
    <label>Supplier/fulfilment notes<textarea name="supplierNotes" defaultValue={item?.supplierNotes} /></label>
    <label>Availability<select name="active" defaultValue={item?.active ? "true" : "false"}><option value="false">Inactive</option><option value="true">Active</option></select></label>
    <button type="submit">Save gift</button>
  </form>;
}
async function AdminCatalogPage() {
  if (!await getAdminUser()) redirect("/login?next=/admin");
  const items = listCatalogItems();

  return (
    <main className="page">
      <h1>Catalog</h1>
      <p className="lede">Curated gifts with known availability and fulfilment notes.</p>
      <section className="card sunny table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>
                  <StatusBadge status={item.type} />
                </td>
                <td>{item.category}</td>
                <td>{currency(item.priceCents)}</td>
                <td>{item.stock}</td>
                <td>{item.supplierNotes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="grid"><CatalogForm />{items.map(item => <CatalogForm key={item.id} item={item} />)}</section>
    </main>
  );
}

export default withPageState(AdminCatalogPage);
