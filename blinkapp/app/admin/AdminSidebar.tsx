"use client";

import { ClipboardCheck, LifeBuoy, Menu, Package, ShieldCheck, ShoppingBag, Store, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";

const sections = [
  { href: "/admin", label: "Storefront", icon: Store },
  { href: "/admin/decisions", label: "Decisions", icon: ClipboardCheck },
  { href: "/admin/orders", label: "Orders", icon: Package },
  { href: "/admin/catalog", label: "Catalog", icon: ShoppingBag },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/support", label: "Support", icon: LifeBuoy }
] as const;

export function AdminSidebar() {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();

  function navigation(mobile: boolean) {
    return (
      <nav aria-label="System admin navigation">
        <div className="admin-nav-title">
          <ShieldCheck size={18} aria-hidden="true" />
          System Admin
          {mobile && (
            <button type="button" className="admin-close" aria-label="Close navigation" onClick={close}>
              <X size={20} aria-hidden="true" />
            </button>
          )}
        </div>
        {sections.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} onClick={mobile ? close : undefined}
            aria-current={pathname === href ? "page" : undefined}>
            <Icon size={19} aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <>
      <aside className="admin-sidebar">{navigation(false)}</aside>
      <button type="button" className="admin-menu-toggle" aria-label="Open admin navigation"
        aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
        <Menu size={22} aria-hidden="true" />
      </button>
      <dialog className="admin-drawer" aria-label="System Admin" ref={drawer}
        onClick={event => { if (event.target === event.currentTarget) close(); }}>
        {navigation(true)}
      </dialog>
    </>
  );
}
