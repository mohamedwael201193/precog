import type { Metadata } from "next";
import {
  Instrument_Serif,
  Inter,
  Inter_Tight,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter-tight",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://precog-savant.vercel.app"),
  title: "PRECOG — Compile nothing. Predict everything.",
  description:
    "Mental execution of a whole 186-file SQL compiler in one SubQ Savant 1.4 context window (865,882 tokens). Verified deterministically against 18,069 executable SQL behaviors.",
  openGraph: {
    title: "PRECOG — Compile nothing. Predict everything.",
    description:
      "99.0% F1 predicting 18,069 SQL outputs across 31 dialects in one 866K-token SubQ Savant 1.4 pass—without executing a single test.",
    url: "https://precog-savant.vercel.app",
    siteName: "PRECOG",
    type: "website",
    images: [
      {
        url: "/images/hero-prism.jpg",
        width: 1200,
        height: 630,
        alt: "PRECOG — Whole-compiler mental execution for sqlglot powered by SubQ Savant 1.4",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PRECOG — Compile nothing. Predict everything.",
    description:
      "99.0% F1 predicting 18,069 SQL outputs across 31 dialects in one 866K-token SubQ Savant 1.4 pass (+30.2 pts DEEP recall vs 128K Grep).",
    images: ["/images/hero-prism.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${interTight.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen antialiased bg-[#F6F8FC] text-[#0B1120]">{children}</body>
    </html>
  );
}
