import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NaamLink — Different names. One verified identity.",
  description: "A synthetic, consent-based name equivalence credential reference implementation.",
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
