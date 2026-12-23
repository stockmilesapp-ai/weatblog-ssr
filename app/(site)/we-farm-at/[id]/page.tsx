import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar } from "@/components/comments/Avatar";
import { Comments } from "@/components/comments/Comments";
import { PhasePill } from "@/components/weFarmAt/JournalList";
import { Ledger, RoundsSection } from "@/components/weFarmAt/Ledger";
import { RoundList } from "@/components/weFarmAt/RoundBox";
import { LedgerSheet } from "@/components/weFarmAt/LedgerSheet";
import { Notes, NotesSection } from "@/components/weFarmAt/Notes";
import { NotesTimeline } from "@/components/weFarmAt/NotesTimeline";
import { OwnerNote } from "@/components/weFarmAt/OwnerNote";
import { journalPath, WE_FARM_AT_PATH } from "@/lib/weFarmAt";
import { acresLabel, formatDay, getEntries, getJournal, getJournals, getNotes, getRounds, type CropJournal } from "@/lib/cropJournals";
import { SITE_NAME, SITE_SHARE_IMAGE } from "@/lib/site";

// The page reads the address to find the journal, so it may wait for the data (as post pages do)
export const instant = false;

// Recent journals are built ahead of time, others on their first visit. With Cache Components the
// list can't be empty, so a placeholder stands in until the first journal exists (it 404s).
const PLACEHOLDER = "__none__";
export async function generateStaticParams() {
  const journals = await getJournals(50);
  return journals.length ? journals.map((j) => ({ id: j.id })) : [{ id: PLACEHOLDER }];
}

async function load(params: PageProps<"/we-farm-at/[id]">["params"]) {
  const { id } = await params;
  return id === PLACEHOLDER ? null : getJournal(id);
}

const titleOf = (j: CropJournal) => `${j.crop}${j.variety ? ` (${j.variety})` : ""} in ${j.village}, ${j.district}`;
const summaryOf = (j: CropJournal) =>
  `${j.ownerName}'s crop journal: ${acresLabel(j.acres)} of ${j.crop}, from ${formatDay(j.startedOn)} to ${formatDay(j.harvestOn)}.`;

export async function generateMetadata({ params }: PageProps<"/we-farm-at/[id]">): Promise<Metadata> {
  const journal = await load(params);
  if (!journal) return { title: "Not available" };
  return {
    title: titleOf(journal),
    description: summaryOf(journal),
    alternates: { canonical: journalPath(journal.id) },
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      url: journalPath(journal.id),
      title: titleOf(journal),
      description: summaryOf(journal),
      images: [SITE_SHARE_IMAGE],
    },
    twitter: { card: "summary_large_image" },
  };
}

/** One farmer's crop journal: built on the server for everyone; its owner also sees a note. */
export default async function JournalPage({ params }: PageProps<"/we-farm-at/[id]">) {
  const journal = await load(params);
  if (!journal) notFound();
  const [entries, rounds, notes] = await Promise.all([getEntries(journal.id), getRounds(journal.id), getNotes(journal.id)]);

  const facts = [
    ["Area", acresLabel(journal.acres)],
    ["Started on", formatDay(journal.startedOn)],
    [journal.phase === "growing" ? "Expected end of crop" : "End of crop", formatDay(journal.harvestOn)],
    ["Place", `${journal.village}, ${journal.district}`],
  ] as const;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-8 pb-16">
      <Link href={WE_FARM_AT_PATH} className="inline-block py-1 text-sm font-semibold text-leaf underline-offset-4 hover:underline">
        <span aria-hidden="true">←</span> We Farm At
      </Link>

      <header className="mt-4 border-b border-soil/20 pb-8">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-balance text-soil sm:text-4xl">{journal.crop}</h1>
          <PhasePill phase={journal.phase} />
          {journal.phase !== "ended" && rounds.length > 0 && (
            <span className="text-sm font-semibold text-muted">Round {rounds.length + 1}</span>
          )}
        </div>
        {journal.variety && <p className="mt-1 text-lg text-ink/80">{journal.variety}</p>}
        <p className="mt-4 flex items-center gap-2 text-sm text-muted">
          <Avatar name={journal.ownerName} photo={journal.ownerPhoto} size="size-8" />
          <span>
            By <span className="font-semibold text-ink">{journal.ownerName}</span>
          </span>
        </p>
      </header>

      <dl className="mt-2 divide-y divide-line">
        {facts.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-3">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-right font-semibold text-ink tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {journal.notes && (
        <section aria-labelledby="about-crop" className="mt-8">
          <h2 id="about-crop" className="text-xl font-bold text-soil">
            About this crop
          </h2>
          <p className="mt-2 max-w-prose leading-relaxed whitespace-pre-line text-ink">{journal.notes}</p>
        </section>
      )}

      <OwnerNote ownerUid={journal.ownerUid} />

      <Suspense
        fallback={
          notes.length > 0 && (
            <NotesSection>
              <NotesTimeline journalId={journal.id} notes={notes} rounds={rounds} />
            </NotesSection>
          )
        }
      >
        <Notes journalId={journal.id} ownerUid={journal.ownerUid} notes={notes} rounds={rounds} />
      </Suspense>

      <section aria-labelledby="ledger" className="mt-10 border-t border-soil/20 pt-8">
        <h2 id="ledger" className="mb-4 text-2xl font-bold text-soil">
          Ledger
        </h2>
        {/* The sheet as built on the server stands in until the browser knows who is reading */}
        <Suspense
          fallback={
            <>
              <LedgerSheet entries={entries} rounds={rounds} acres={journal.acres} />
              {rounds.length > 0 && (
                <RoundsSection>
                  <RoundList rounds={rounds} entries={entries} acres={journal.acres} />
                </RoundsSection>
              )}
            </>
          }
        >
          <Ledger
            journalId={journal.id}
            ownerUid={journal.ownerUid}
            acres={journal.acres}
            endOn={journal.harvestOn}
            entries={entries}
            rounds={rounds}
          />
        </Suspense>
      </section>

      {/* Readers' questions and the farmer's answers: the post comments, on this journal */}
      <div className="mt-10 border-t border-soil/20 pt-8">
        <Comments target={{ collection: "cropJournals", id: journal.id }} ownerUid={journal.ownerUid} closed={false} />
      </div>
    </main>
  );
}
