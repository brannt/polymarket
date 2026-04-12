import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Polymarket Tail Event Screener",
  description: "Manual dashboard for screening Polymarket tail-event markets.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <nav className="app-nav">
          <Link href="/" className="app-nav-brand">
            Polymarket Screener
          </Link>
          <div className="app-nav-links">
            <Link href="/">Markets</Link>
            <Link href="/settings">Settings</Link>
          </div>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
