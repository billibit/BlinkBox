import type { Metadata } from "next";
import { Gift } from "lucide-react";
import Link from "next/link";
import { AccountDock } from "@/components/account/AccountDock";
import "./globals.css";
import { origin } from "@/lib/discovery";

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: { default: "BlinkBox | AI Surprise Gifting", template: "%s | BlinkBox" },
  description: "Discover thoughtful surprise gifts chosen by your AI companion, within a budget you control.",
  robots: { index: false, follow: false },
  icons: { icon: "/icon.svg" },
  openGraph: { type: "website", siteName: "BlinkBox", title: "BlinkBox | AI Surprise Gifting", description: "Thoughtful surprise gifts within a budget you control." },
  twitter: { card: "summary", title: "BlinkBox | AI Surprise Gifting", description: "Thoughtful surprise gifts within a budget you control." }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <div className="shell">
          <header className="topbar">
            <Link className="brand" href="/">
              <span className="brand-mark" aria-hidden="true">
                <Gift size={20} strokeWidth={3} />
              </span>
              BlinkBox
            </Link>
          </header>
          {children}
          <footer className="site-footer">
            <Link prefetch={false} href="/how-it-works">How it works</Link>
            <Link prefetch={false} href="/guides">Gift guides</Link>
            <Link prefetch={false} href="/faq">FAQ</Link>
            <Link prefetch={false} href="/about">About</Link>
            <Link href="/support">Support</Link>
            <Link href="/terms">Terms</Link>
            <span>@copyrights BlinkBox AI company</span>
          </footer>
          <AccountDock />
        </div>
      </body>
    </html>
  );
}
