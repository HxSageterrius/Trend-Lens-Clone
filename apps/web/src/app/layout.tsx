import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TrendLens 2.0 — Visual Trend Intelligence",
  description:
    "AI-powered visual trend discovery, clustering, similarity retrieval, and forecasting for Fashion and Automobiles.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F7F8FA] text-neutral-900 antialiased">
        {children}
      </body>
    </html>
  );
}
