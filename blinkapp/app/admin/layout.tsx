import { withPageState } from "@/lib/database-state";
import { getOfficialSessionUser } from "@/lib/auth";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getOfficialSessionUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent("/admin")}`);
  }
  if (!user.isAdmin) {
    redirect("/admin-access-pending");
  }

  return (
    <>
      <nav className="admin-strip" aria-label="System admin navigation">
        <span>
          <ShieldCheck size={16} strokeWidth={3} />
          System Admin
        </span>
        <Link href="/admin">Storefront</Link>
        <Link href="/admin/decisions">Decisions</Link>
        <Link href="/admin/orders">Orders</Link>
        <Link href="/admin/catalog">Catalog</Link>
        <Link href="/admin/users">Users</Link>
        <Link href="/admin/support">Support</Link>
      </nav>
      {children}
    </>
  );
}

export default withPageState(AdminLayout);
