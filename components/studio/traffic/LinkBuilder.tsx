"use client";

import { useState } from "react";
import { cleanCampaign } from "@/lib/traffic";
import type { StudioPost } from "@/lib/client/studioPosts";
import { postHref } from "@/lib/client/studioComments";

const SOURCES = [
  { value: "instagram", label: "Instagram" },
  { value: "youtube", label: "YouTube" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "facebook", label: "Facebook" },
  { value: "x", label: "X" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "other", label: "Other" },
] as const;

/**
 * Makes a tagged link for a promotion: a post (or the home page), where it will be shared and a
 * campaign name. Nothing is saved; the tags in the link are what the counter reads.
 */
export function LinkBuilder({ posts, handle }: { posts: StudioPost[]; handle: string | null }) {
  const pages = posts
    .map((p) => ({ id: p.id, title: p.title || "Untitled", href: postHref(p, handle) }))
    .filter((p): p is { id: string; title: string; href: string } => p.href !== null);
  const [page, setPage] = useState("/");
  const [source, setSource] = useState<string>("instagram");
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);

  const campaign = cleanCampaign(name);
  const params = new URLSearchParams({ utm_source: source });
  if (campaign) params.set("utm_campaign", campaign);
  // The address the studio is open on: the live site, or this computer while testing
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const link = `${origin}${page}?${params}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const field = "h-10 w-full min-w-0 rounded-sm border border-line bg-surface px-3 text-sm text-ink";

  return (
    <section aria-labelledby="link-builder" className="mt-12 border-t border-line pt-8">
      <h2 id="link-builder" className="text-lg font-bold text-soil">
        Make a tracked link
      </h2>
      <p className="mt-1 max-w-prose text-sm text-muted">
        Share this link in a post, a video description or your bio. Visits and reads from it show under
        &ldquo;Where they came from&rdquo; and &ldquo;Campaigns&rdquo; above. Use a new campaign name for each reel
        or video you want to compare.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="block text-sm font-semibold text-ink">
          Page
          <select value={page} onChange={(e) => setPage(e.target.value)} className={`mt-1 ${field}`}>
            <option value="/">Home page</option>
            {pages.map((p) => (
              <option key={p.id} value={p.href}>
                {p.title.slice(0, 70)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-ink">
          Shared on
          <select value={source} onChange={(e) => setSource(e.target.value)} className={`mt-1 ${field}`}>
            {SOURCES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-ink">
          Campaign name <span className="font-normal text-muted">(optional)</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="reel-dec20"
            maxLength={60}
            className={`mt-1 ${field}`}
          />
        </label>
      </div>
      {name && campaign !== name && (
        <p className="mt-2 text-xs text-muted">
          Saved as <code className="font-mono">{campaign ?? "(nothing: use letters or numbers)"}</code>: lowercase
          letters, numbers, - and _ only.
        </p>
      )}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <output className="min-w-0 flex-1 break-all rounded-sm border border-line bg-paper/60 px-3 py-2 font-mono text-xs text-ink">
          {link}
        </output>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-leaf px-5 text-sm font-semibold text-page hover:bg-leaf/90"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className="sr-only" role="status">
        {copied ? "Link copied" : ""}
      </p>
    </section>
  );
}
