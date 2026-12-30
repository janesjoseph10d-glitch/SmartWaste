import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import { LiquidGlass } from "@/components/liquid-glass";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Smart Waste Watch — Kochi", template: "%s · Smart Waste Watch" },
  description: "Report waste in public spaces, track cleanup and see report hotspots across Kochi.",
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/favicon.png", type: "image/png" }], apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Waste Watch", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#0a1c10",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:text-forest focus:px-3 focus:py-2">
          Skip to content
        </a>
        {children}
        <LiquidGlass />
        <div aria-hidden className="splash canopy">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={132} height={132} loading="lazy" />
        </div>
      </body>
    </html>
  );
}
