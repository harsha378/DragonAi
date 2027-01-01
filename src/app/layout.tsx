import type { Metadata, Viewport } from "next";
import { Inter, Sora, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const sora = Sora({ variable: "--font-sora", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://www.dragonai.in"),
  alternates: { canonical: "/" },
  title: "Dragon AI — Race ahead in every interview",
  description:
    "Dragon AI is your real-time interview co-pilot. Live transcription, resume-grounded answers in under a second, and an overlay that stays invisible on screen share.",
  icons: { icon: "/icon.png" },
  openGraph: {
    title: "Dragon AI — Your real-time interview co-pilot",
    description: "Sub-second, resume-grounded answers in an overlay only you can see.",
    type: "website",
    url: "/",
    siteName: "Dragon AI",
  },
};

export const viewport: Viewport = {
  themeColor: "#2563eb",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${sora.variable} ${mono.variable}`}>
      <body className="grain">{children}</body>
    </html>
  );
}
