import type { Metadata } from "next";
import type { ReactNode } from "react";

// Only ever shown inside the studio editor's preview iframe: no site header, never indexed.
export const metadata: Metadata = {
  title: "Preview",
  robots: { index: false, follow: false },
};

export default function PreviewLayout({ children }: { children: ReactNode }) {
  return children;
}
