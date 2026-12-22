import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SITE_DESCRIPTION, SITE_NAME, SITE_SHARE_IMAGE, SITE_URL } from "@/lib/site";
import { PAGE_COLOURS, themeInit } from "@/lib/theme";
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
  description: SITE_DESCRIPTION,
  // The home page's share preview. Pages with their own openGraph replace this whole block,
  // so each of them names its picture too.
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    url: "/",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    locale: "en_IN",
    images: [SITE_SHARE_IMAGE],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: PAGE_COLOURS.day,
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${pacifico.variable} h-full`}>
      <head>
        <script id="weat-appearance" dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body className="flex min-h-full flex-col">
        {/* Reader pages add the site header and footer in app/(site)/layout.tsx; the studio has its own. */}
        {children}
      </body>
    </html>
  );
}
