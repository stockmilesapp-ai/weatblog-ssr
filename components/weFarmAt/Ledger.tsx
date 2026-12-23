"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/client/auth";
import type { LedgerEntry, Round } from "@/lib/ledger";
import { EntryForm } from "./EntryForm";
import { LedgerSheet, LedgerTotals } from "./LedgerSheet";
import { RoundList } from "./RoundBox";
import { RoundsPanel } from "./RoundsPanel";

/**
 * A journal's ledger and its rounds. Everyone sees what was built on the server. When the
 * journal's owner is signed in, it reloads entries and rounds fresh from Firestore and adds the
 * owner's controls. The entry form takes the table's place and lives in the address (?entry=new
 * or ?entry=<id>), so the phone's Back button returns to the table.
 */
export function Ledger({
  journalId,
  ownerUid,
  acres,
  endOn,
  entries: initial,
  rounds: initialRounds,
}: {
  journalId: string;
  ownerUid: string;
  acres: number;
  endOn: string;
  entries: LedgerEntry[];
  rounds: Round[];
}) {
  const { viewer } = useAuth();
  const isOwner = viewer?.uid === ownerUid;
  const router = useRouter();
  const pathname = usePathname();
  const param = useSearchParams().get("entry");

  const [entries, setEntries] = useState(initial);
  const [rounds, setRounds] = useState(initialRounds);
  const [fresh, setFresh] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  // True when this page opened the form, so closing it can go back instead of adding history
  const openedHere = useRef(false);

  async function reload() {
    try {
      const { listEntries, listRounds } = await import("@/lib/client/ledger");
      const [nextEntries, nextRounds] = await Promise.all([listEntries(journalId), listRounds(journalId)]);
      setEntries(nextEntries);
      setRounds(nextRounds);
    } catch (error) {
      console.error("reload failed", error);
    } finally {
      setFresh(true);
    }
  }

  useEffect(() => {
    // Only the owner needs entries newer than the page's copy
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the fetch's result arrives later
    if (isOwner) void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload depends only on journalId
  }, [isOwner, journalId]);

  const open = (target: string) => {
    openedHere.current = true;
    setFocusId(null);
    router.push(`${pathname}?entry=${target}`, { scroll: false });
  };

  const close = async ({ savedId, changed }: { savedId: string | null; changed: boolean }) => {
    if (changed) await reload();
    setFocusId(savedId);
    if (openedHere.current) router.back();
    else router.replace(pathname, { scroll: false });
    openedHere.current = false;
  };

  const owner = isOwner && fresh;
  const ended = rounds.some((r) => r.final);
  const roundIds = new Set(rounds.map((r) => r.id));
  const editing = owner && param ? (param === "new" ? null : entries.find((e) => e.id === param)) : undefined;
  // An address with an entry that isn't (or isn't yet) in this ledger shows the table; no new
  // entries once the crop has ended
  const showForm = owner && param && ((param === "new" && !ended) || editing);

  if (showForm) {
    return (
      <div className="flex flex-col gap-6">
        <LedgerTotals entries={entries} acres={acres} />
        <EntryForm
          key={param}
          journalId={journalId}
          entry={editing ?? null}
          // A tag to a round that no longer exists is dropped (the entry is in the open round)
          settlementId={editing && roundIds.has(editing.settlementId) ? editing.settlementId : ""}
          onClose={close}
        />
      </div>
    );
  }

  return (
    <>
      <LedgerSheet
        key={focusId ?? "sheet"}
        entries={entries}
        rounds={rounds}
        acres={acres}
        focusId={focusId}
        owner={owner ? { onAdd: ended ? undefined : () => open("new"), onEdit: open } : undefined}
      />
      {owner ? (
        <RoundsSection>
          <RoundsPanel journalId={journalId} endOn={endOn} acres={acres} entries={entries} rounds={rounds} onChanged={reload} />
        </RoundsSection>
      ) : (
        rounds.length > 0 && (
          <RoundsSection>
            <RoundList rounds={rounds} entries={entries} acres={acres} />
          </RoundsSection>
        )
      )}
    </>
  );
}

/** "Rounds" under the ledger; the page's fallback uses it too */
export function RoundsSection({ children }: { children: React.ReactNode }) {
  return (
    <section aria-labelledby="rounds" className="mt-10">
      <h3 id="rounds" className="mb-4 text-xl font-bold text-soil">
        Rounds
      </h3>
      {children}
    </section>
  );
}
