import { RootProvider } from "fumadocs-ui/provider/next";
import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai, JetBrains_Mono, Noto_Sans_Thai_Looped } from "next/font/google";
import type { ReactNode } from "react";
import { BRAND_CONFIG } from "@/lib/brand";
import "./globals.css";

const sans = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-thai",
});
const looped = Noto_Sans_Thai_Looped({
  subsets: ["thai"],
  weight: ["400", "500"],
  variable: "--font-noto-looped",
});
const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains",
});

export const metadata: Metadata = {
  title: { default: BRAND_CONFIG.name, template: `%s · ${BRAND_CONFIG.name}` },
  description: BRAND_CONFIG.taglineTh,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="th"
      className={`${sans.variable} ${looped.variable} ${mono.variable}`}
      // next-themes writes data-theme before hydration.
      suppressHydrationWarning
    >
      <body>
        <RootProvider
          theme={{ attribute: "data-theme", defaultTheme: "light", enableSystem: true }}
          search={{ enabled: false }}
        >
          {children}
        </RootProvider>
      </body>
    </html>
  );
}
