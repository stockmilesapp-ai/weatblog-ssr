import type { ReactNode } from "react";

/**
 * The compact We Farm At poster: one paper band with the heading and a line of text on the left
 * and the sign-in actions on the right. On phones the actions go under the text, full width.
 */
export function Poster({ title, children, actions }: { title: string; children: ReactNode; actions: ReactNode }) {
  return (
    <header className="flex flex-col gap-5 rounded-2xl border border-line bg-paper px-5 py-5 sm:flex-row sm:items-center sm:gap-8 sm:px-7 sm:py-6">
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-bold leading-tight tracking-tight text-balance text-soil sm:text-3xl">{title}</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-ink/80">{children}</p>
      </div>
      <div className="shrink-0 sm:max-w-80">{actions}</div>
    </header>
  );
}
