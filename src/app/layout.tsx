import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GymSO — Multi-Tenant Gym Management SaaS",
  description:
    "Run your gym operations, memberships, attendance, manual payments, workout plans, and white-label member portals in one clean platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
