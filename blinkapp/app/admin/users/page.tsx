import { getAdminUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { withPageState } from "@/lib/database-state";
import { getState } from "@/lib/mock-store";
import { getLatestBudget, getRemainingBudget } from "@/lib/budget-service";
import { currency } from "@/lib/utils";
import { hasShippingAddress } from "@/lib/address-service";

export const dynamic = "force-dynamic";

async function AdminUsersPage() {
  if (!await getAdminUser()) redirect("/login?next=/admin");
  const users = getState().users;

  return (
    <main className="page">
      <h1>Users</h1>
      <section className="card sky table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Email status</th>
              <th>System Admin</th>
              <th>Shipping</th>
              <th>Role</th>
              <th>Budget</th>
              <th>Remaining budget</th>
              <th>Status</th>
              <th>Timezone</th>
              <th>Gift schedule</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const budget = getLatestBudget(user.id);
              const schedules = getState().schedules.filter(row => row.userId === user.id);
              const paused = schedules.some(row => row.paused);
              return (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.email ?? user.pendingEmail ?? "-"}</td>
                  <td>{user.status}</td>
                  <td>{user.isAdmin ? "Yes" : "No"}</td>
                  <td>{hasShippingAddress(user.id) ? "Ready" : "Missing"}</td>
                  <td>{user.role}</td>
                  <td>{budget ? currency(budget.budgetAmountCents) : "-"}</td>
                  <td>{budget ? currency(getRemainingBudget(user.id)) : "-"}</td>
                  <td>{budget?.status ?? "-"}</td>
                  <td>{user.timezone}</td>
                  <td>
                    {schedules.length ? (
                      <form action="/api/admin/schedules" method="post">
                        <input type="hidden" name="userId" value={user.id} />
                        <button type="submit" name="action" value={paused ? "resume" : "pause"}>
                          {paused ? "Resume gifts" : "Pause gifts"}
                        </button>
                      </form>
                    ) : "No schedule"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </main>
  );
}

export default withPageState(AdminUsersPage);
