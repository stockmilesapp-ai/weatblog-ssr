import type { Metadata } from "next";
import { Poster } from "@/components/weFarmAt/Poster";
import { JournalList } from "@/components/weFarmAt/JournalList";
import { StartActions } from "@/components/weFarmAt/StartPanel";
import { getJournals } from "@/lib/cropJournals";
import { SITE_NAME, SITE_SHARE_IMAGE } from "@/lib/site";

// Navigations here may wait for the data: its cache is too short for an instant shell (as on the home page).
export const instant = false;

const DESCRIPTION = "We Farm At: crop journals written by farmers, from the first ploughing to the last sale.";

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

/**
 * The poster (heading, text and sign-in), the rule, then every farmer's crop journal. Crop journals are
 * their own kind of document, not blog posts in the Farming category. Built on the server and
 * cached like the home page; the sign-in actions know who is signed in only in the browser.
 */
export default async function WeFarmAtPage() {
  const journals = await getJournals();
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-8 pb-16">
      <Poster title="Welcome to We Farm At" actions={<StartActions step="start" />}>
        A place for farmers to write the whole journey of a crop, from the first ploughing to the last sale,
        so other farmers can learn from it.
      </Poster>

      {/* Every journal, readable by everyone; only its owner can edit it */}
      <section aria-labelledby="journals" className="mt-8 border-t border-soil/20 pt-8">
        <h2 id="journals" className="text-xl font-bold text-soil">
          Crop journals
        </h2>
        <JournalList journals={journals} />
      </section>
    </main>
  );
}
