import type { Metadata } from "next";
import { Figtree, Inter } from "next/font/google";
import { getPropertyDisplayName } from "@/lib/property-branding";
import "./globals.css";

const figtree = Figtree({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-figtree",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const propertyName = await getPropertyDisplayName();
  return {
    title: `${propertyName} - Operasional & Laba Harian`,
    description: `PMS & Laporan Laba Harian ${propertyName}`,
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`h-full antialiased ${figtree.variable} ${inter.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full bg-[#FCFCFE] text-[#0B1220] font-sans"
      >
        {children}
      </body>
    </html>
  );
}
