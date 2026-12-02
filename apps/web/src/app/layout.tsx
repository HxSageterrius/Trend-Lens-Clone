import type { Metadata } from "next";

import { AppShell } from "@/components/AppShell";
import { TrendLensProvider } from "@/components/TrendLensContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "TrendLens 2.0 — Visual Trend Intelligence",
  description:
    "AI-powered visual trend discovery, clustering, similarity retrieval, and Prophet forecasting for Fashion and Cars.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F7F8FA] text-neutral-900 antialiased">
        <TrendLensProvider>
          <AppShell>{children}</AppShell>
        </TrendLensProvider>
      </body>
    </html>
  );
}
