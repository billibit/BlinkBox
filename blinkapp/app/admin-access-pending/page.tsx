import { withPageState } from "@/lib/database-state";
import { getOfficialSessionUser } from "@/lib/auth";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

async function AdminAccessPendingPage() {
  const user = await getOfficialSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/admin")}`);
  if (user.isAdmin) redirect("/admin");

  return (
    <main className="page">
      <section className="card soft center-card stack">
        <h1>Admin access pending</h1>
        <p className="lede">
          <ShieldAlert size={22} strokeWidth={3} />
          This private admin URL is available only to accounts marked as System Admin in the
          database.
        </p>
        <p className="muted">
          Signed in as {user.email ?? user.pendingEmail ?? user.name}. Ask a system administrator
          to set <strong>isAdmin</strong> for this account in the database.
        </p>
        <Link className="button secondary" href="/">
          Back to BlinkBox
        </Link>
      </section>
    </main>
  );
}

export default withPageState(AdminAccessPendingPage);
