import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// The only web font on the site, and only for the logo. Everything else uses the system font.
const pacifico = localFont({
  src: "./fonts/pacifico-latin-400-normal.woff2",
  weight: "400",
  display: "swap",
  variable: "--font-pacifico",
});

export const metadata: Metadata = {
  // Relative URLs in page metadata (canonical, og:image) become full URLs on this address
  metadataBase: SITE_URL,
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: "From Code to Crops: a software engineer becoming a farmer in Andhra Pradesh, learning in public.",
};

export const viewport: Viewport = {
  themeColor: "#faf6ef",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${pacifico.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
