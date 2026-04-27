import type { Metadata } from "next";
import { Inter, Fraunces, Cinzel, Pinyon_Script } from "next/font/google";
import "./globals.css";

const sans = Inter({ variable: "--font-sans", subsets: ["latin"] });
const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz", "SOFT"],
});
const caps = Cinzel({
  variable: "--font-caps",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});
const script = Pinyon_Script({
  variable: "--font-script",
  subsets: ["latin"],
  weight: ["400"],
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://sbuciechef.net";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Bloom & Evolve — A Mother's Day Experience by Chef Sbucie",
  description:
    "A Mother's Day brunch in Hillcrest. 3-course meal, live band, massage, luxury Mercedes-Benz test drive and surprise guest speakers. Saturday 9 May 2026.",
  openGraph: {
    title: "Bloom & Evolve — A Mother's Day Experience",
    description:
      "Celebrate. Connect. Be pampered. Saturday 9 May 2026, Hillcrest. Tickets selling now.",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${display.variable} ${caps.variable} ${script.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-cream text-ink">{children}</body>
    </html>
  );
}
