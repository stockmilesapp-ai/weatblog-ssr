"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/client/auth";
import type { Round } from "@/lib/ledger";
import type { JournalNote } from "@/lib/notes";
import { NoteForm } from "./NoteForm";
import { NotesTimeline } from "./NotesTimeline";

/**
 * A journal's field notes. Everyone sees what was built on the server. When the journal's owner
 * is signed in, it reloads the notes fresh from Firestore and adds Add note and Edit note. The
 * form takes the timeline's place and lives in the address (?note=new or ?note=<id>), so the
 * phone's Back button returns to the timeline.
 */
export function Notes({
  journalId,
  ownerUid,
  notes: initial,
  rounds,
}: {
  journalId: string;
  ownerUid: string;
  notes: JournalNote[];
  rounds: Round[];
}) {
  const { viewer } = useAuth();
  const isOwner = viewer?.uid === ownerUid;
  const router = useRouter();
  const pathname = usePathname();
  const param = useSearchParams().get("note");

  const [notes, setNotes] = useState(initial);
  const [fresh, setFresh] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const openedHere = useRef(false);

  async function reload() {
    try {
      const { listNotes } = await import("@/lib/client/notes");
      setNotes(await listNotes(journalId));
    } catch (error) {
      console.error("reload notes failed", error);
    } finally {
      setFresh(true);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the fetch's result arrives later
    if (isOwner) void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload depends only on journalId
  }, [isOwner, journalId]);

  const open = (target: string) => {
    openedHere.current = true;
    setFocusId(null);
    router.push(`${pathname}?note=${target}`, { scroll: false });
  };

  const close = async ({ savedId, changed }: { savedId: string | null; changed: boolean }) => {
    if (changed) await reload();
    setFocusId(savedId);
    if (openedHere.current) router.back();
    else router.replace(pathname, { scroll: false });
    openedHere.current = false;
  };

  const owner = isOwner && fresh;
  const editing = owner && param ? (param === "new" ? null : notes.find((n) => n.id === param)) : undefined;
  const showForm = owner && param && (param === "new" || editing);

  // Readers don't see an empty section; the owner sees it, with Add note
  if (!owner && notes.length === 0) return null;

  return (
    <NotesSection>
      {showForm ? (
        <NoteForm key={param} journalId={journalId} note={editing ?? null} onClose={close} />
      ) : (
        <NotesTimeline
          journalId={journalId}
          key={focusId ?? "timeline"}
          notes={notes}
          rounds={rounds}
          focusId={focusId}
          owner={owner ? { onAdd: () => open("new"), onEdit: open } : undefined}
        />
      )}
    </NotesSection>
  );
}

/** "Field notes", before the ledger; the page's fallback uses it too */
export function NotesSection({ children }: { children: React.ReactNode }) {
  return (
    <section aria-labelledby="field-notes" className="mt-10 border-t border-soil/20 pt-8">
      <h2 id="field-notes" className="mb-4 text-2xl font-bold text-soil">
        Field notes
      </h2>
      {children}
    </section>
  );
}
