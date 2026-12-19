import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-grotesk",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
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
    "Whole-compiler mental execution for tobymao/sqlglot in one 865,882-token SubQ Savant 1.4 pass. 95.6% F1, 88.3% DEEP recall (+27.3 pts vs 128K), verified against 18,069 executable SQL behaviors.",
  openGraph: {
    title: "PRECOG — Compile nothing. Predict everything.",
    description:
      "95.6% F1 predicting 18,069 SQL behaviors across 31 dialects in one 865,882-token SubQ Savant 1.4 pass (+27.3 pts DEEP recall vs 128K) — zero tests executed.",
    url: "https://precog-savant.vercel.app",
    siteName: "PRECOG",
    type: "website",
    images: [
      {
        url: "/images/og-precog-command-deck.png",
        width: 1200,
        height: 630,
        alt: "PRECOG — Whole-compiler mental execution for tobymao/sqlglot on SubQ Savant 1.4",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PRECOG — Compile nothing. Predict everything.",
    description:
      "95.6% F1 and 88.3% DEEP recall (+27.3 pts vs 128K) predicting 18,069 SQL behaviors across 31 dialects in one 866K SubQ Savant 1.4 pass.",
    images: ["/images/og-precog-command-deck.png"],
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
      className={`${plusJakarta.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen antialiased bg-[#FFFFFF] text-[#1A1A1A]">
        {children}
      </body>
    </html>
  );
}
