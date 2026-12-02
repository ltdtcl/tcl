import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";

export const metadata: Metadata = {
  title: "Tropical Consulting Ltd | Customer Support, 24/7",
  description: "Part of an international group, rooted in Mauritius. Customer support and service excellence, around the clock."
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en">
    <head>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Outfit:wght@600;700;800&family=Plus+Jakarta+Sans:wght@200..800&display=swap"
      />
      <style>{":root{--font-body:'Plus Jakarta Sans';--font-display:'Outfit'}"}</style>
      <noscript><style>{".reveal{opacity:1!important;transform:none!important}"}</style></noscript>
    </head>
    <body><Header />{children}<Footer /></body>
  </html>;
}
