import { withPageState } from "@/lib/database-state";
import { getOfficialSessionUser } from "@/lib/auth";
import { AdminSidebar } from "./AdminSidebar";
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
    <div className="admin-layout">
      <AdminSidebar />
      {children}
    </div>
  );
}

export default withPageState(AdminLayout);
