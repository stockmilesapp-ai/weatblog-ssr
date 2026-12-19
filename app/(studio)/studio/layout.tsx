import type { Metadata } from "next";
import { StudioGate } from "@/components/studio/StudioGate";

// Writers only: search engines should never list studio pages.
export const metadata: Metadata = {
  title: { default: "Studio", template: "%s · Studio · WeAtBlog" },
  robots: { index: false, follow: false },
};

/** The studio has its own header (in StudioGate) instead of the reader site's. */
export default function StudioLayout({ children }: LayoutProps<"/studio">) {
  return <StudioGate>{children}</StudioGate>;
}
