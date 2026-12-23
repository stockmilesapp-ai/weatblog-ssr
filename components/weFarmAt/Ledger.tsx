"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/client/auth";
import type { LedgerEntry } from "@/lib/ledger";
import { EntryForm } from "./EntryForm";
import { LedgerSheet, LedgerTotals } from "./LedgerSheet";

/**
 * A journal's ledger. Everyone sees the sheet built on the server. When the journal's owner is
 * signed in, it reloads the entries fresh from Firestore and adds "Add entry" and "Edit entry".
 * The form takes the table's place and lives in the address (?entry=new or ?entry=<id>), so the
 * phone's Back button returns to the table.
 */
export function Ledger({
  journalId,
  ownerUid,
  acres,
  entries: initial,
}: {
  journalId: string;
  ownerUid: string;
  acres: number;
  entries: LedgerEntry[];
}) {
  const { viewer } = useAuth();
  const isOwner = viewer?.uid === ownerUid;
  const router = useRouter();
  const pathname = usePathname();
  const param = useSearchParams().get("entry");

  const [entries, setEntries] = useState(initial);
  const [fresh, setFresh] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  // True when this page opened the form, so closing it can go back instead of adding history
  const openedHere = useRef(false);

  async function reload() {
    try {
      const { listEntries } = await import("@/lib/client/ledger");
      setEntries(await listEntries(journalId));
    } catch (error) {
      console.error("listEntries failed", error);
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

  const editing = isOwner && param ? (param === "new" ? null : entries.find((e) => e.id === param)) : undefined;
  // An address with an entry that isn't (or isn't yet) in this ledger shows the table
  const showForm = isOwner && param && (param === "new" || editing);

  if (showForm) {
    return (
      <div className="flex flex-col gap-6">
        <LedgerTotals entries={entries} acres={acres} />
        <EntryForm key={param} journalId={journalId} entry={editing ?? null} onClose={close} />
      </div>
    );
  }

  return (
    <LedgerSheet
      key={focusId ?? "sheet"}
      entries={entries}
      acres={acres}
      focusId={focusId}
      owner={isOwner && fresh ? { onAdd: () => open("new"), onEdit: open } : undefined}
    />
  );
}
