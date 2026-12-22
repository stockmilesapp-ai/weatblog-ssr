import type { Metadata } from "next";
import { Poster } from "@/components/weFarmAt/Poster";
import { Greeting, NewJournal, StartActions } from "@/components/weFarmAt/StartPanel";

export const metadata: Metadata = {
  title: "Start a crop journal",
  alternates: { canonical: "/we-farm-at/new" },
  // A page for signed-in farmers, with nothing for search results
  robots: { index: false, follow: true },
};

/** The crop form for a signed-in farmer; sign-in in the poster when signed out. */
export default function NewJournalPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-8 pb-16">
      <Poster title="Start a crop journal" actions={<StartActions step="new" />}>
        <Greeting />
      </Poster>
      <section aria-label="Crop details" className="mt-8">
        <NewJournal />
      </section>
    </main>
  );
}
