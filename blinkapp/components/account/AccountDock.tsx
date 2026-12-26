import { Gift, HelpCircle, UserRound, WalletCards } from "lucide-react";

const links = [
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/budget", label: "Budget", icon: WalletCards },
  { href: "/gifts", label: "Gift history", icon: Gift },
  { href: "/support", label: "Support", icon: HelpCircle }
];

export function AccountDock() {
  return (
    <details className="account-dock">
      <summary aria-label="Open account menu">
        <UserRound size={18} strokeWidth={2.8} />
      </summary>
      <nav aria-label="Account menu">
        {links.map(({ href, label, icon: Icon }) => (
          <a href={href} key={href}>
            <Icon size={17} strokeWidth={2.8} />
            <span>{label}</span>
          </a>
        ))}
      </nav>
    </details>
  );
}
