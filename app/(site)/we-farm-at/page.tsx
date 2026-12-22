import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME, SITE_SHARE_IMAGE } from "@/lib/site";

const DESCRIPTION = "We Farm At: crop journals from real farms. Coming soon on WeAtBlog.";

export const metadata: Metadata = {
  title: "We Farm At",
  description: DESCRIPTION,
  alternates: { canonical: "/we-farm-at" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    url: "/we-farm-at",
    title: "We Farm At",
    description: DESCRIPTION,
    images: [SITE_SHARE_IMAGE],
  },
  twitter: { card: "summary_large_image" },
};

/** A static welcome page for now. The crop journals will be built here. */
export default function WeFarmAtPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-10 pb-16">
      <header className="border-b border-soil/20 pb-10">
        <h1 className="text-3xl font-bold leading-tight tracking-tight text-balance text-soil sm:text-4xl">
          Welcome to We Farm At
        </h1>
        <p className="mt-5 max-w-prose text-lg leading-relaxed text-ink/80">
          A place for farmers to write the whole journey of a crop, from the first ploughing to the last
          sale, so other farmers can learn from it.
        </p>
      </header>

      <p className="mt-10 max-w-prose leading-relaxed text-ink">
        We&apos;re building it now. Until then, read the{" "}
        <Link href="/?category=farming" className="font-semibold text-leaf underline underline-offset-4">
          farming stories
        </Link>{" "}
        on WeAtBlog.
      </p>
    </main>
  );
}
