import type { Metadata } from "next";
import { Gift } from "lucide-react";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "BlinkBox",
  description: "AI-assisted surprise gifting"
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
            <Link href="/support">Support</Link>
          </footer>
        </div>
      </body>
    </html>
  );
}
