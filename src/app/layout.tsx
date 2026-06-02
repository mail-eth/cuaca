import type { Metadata } from "next";
import { DM_Sans, Space_Grotesk } from "next/font/google";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Cuaca — Cuaca hari ini, bahasa manusia.",
  description:
    "Cuaca hari ini, bahasa manusia. Info cuaca yang gampang dipahami — suhu, UV, AQI, dan rekomendasi harian.",
  keywords: ["cuaca", "weather", "indonesia", "ramalan cuaca", "UV index", "AQI"],
  openGraph: {
    title: "Cuaca",
    description: "Cuaca hari ini, bahasa manusia.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${dmSans.variable} ${spaceGrotesk.variable} antialiased`}
    >
      <body className="min-h-screen bg-bg text-text">{children}</body>
    </html>
  );
}
