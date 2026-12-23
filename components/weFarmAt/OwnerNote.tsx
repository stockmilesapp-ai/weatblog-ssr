"use client";

import { useAuth } from "@/lib/client/auth";

/**
 * Shown only to the journal's owner, once the browser knows who is signed in. The rules are what
 * stop anyone else changing a journal; this only decides what the page offers.
 */
export function OwnerNote({ ownerUid }: { ownerUid: string }) {
  const { viewer } = useAuth();
  if (!viewer || viewer.uid !== ownerUid) return null;
  return (
    <p className="mt-6 rounded-xl border border-line bg-paper px-4 py-3 text-sm text-ink/80">
      <strong className="font-semibold text-soil">This is your journal.</strong> Only you can add to its ledger (every
      expense, sale and what you learned from each) and its field notes.
    </p>
  );
}
