import Link from "next/link";
import { Avatar } from "@/components/comments/Avatar";
import { acresLabel, formatDay, type CropJournal } from "@/lib/cropJournals";
import { journalPath } from "@/lib/weFarmAt";

/** "Growing" in leaf, "Harvested" in soil: a word, never colour alone */
export function StatusPill({ status }: { status: CropJournal["status"] }) {
  return status === "harvested" ? (
    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold text-soil ring-1 ring-soil/30">Harvested</span>
  ) : (
    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold text-leaf ring-1 ring-leaf/30">Growing</span>
  );
}

/** Rows separated by hairlines. The crop is the row's one link, stretched over the row. */
export function JournalList({ journals }: { journals: CropJournal[] }) {
  if (!journals.length) {
    return <p className="mt-2 text-muted">No crop journals yet. Be the first to start one.</p>;
  }
  return (
    <ul className="mt-2 divide-y divide-line">
      {journals.map((j) => (
        <li key={j.id} className="relative py-5 hover:bg-surface/60">
          <div className="flex items-start justify-between gap-3">
            <h3 className="min-w-0 text-lg font-bold text-soil">
              <Link href={journalPath(j.id)} className="no-underline after:absolute after:inset-0 hover:underline hover:underline-offset-4">
                {j.crop}
                {j.variety && <span className="font-semibold text-ink/70"> · {j.variety}</span>}
              </Link>
            </h3>
            <StatusPill status={j.status} />
          </div>
          <p className="mt-1 text-sm text-ink/80">
            {acresLabel(j.acres)} in {j.village}, {j.district}
          </p>
          <p className="mt-0.5 text-sm text-muted tabular-nums">
            {formatDay(j.startedOn)} → {formatDay(j.harvestOn)}
          </p>
          <p className="mt-2 flex items-center gap-2 text-sm text-muted">
            <Avatar name={j.ownerName} photo={j.ownerPhoto} size="size-6" />
            {j.ownerName}
          </p>
        </li>
      ))}
    </ul>
  );
}
