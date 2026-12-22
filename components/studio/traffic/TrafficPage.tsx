"use client";

import { useEffect, useState } from "react";
import { SpinnerIcon } from "@/components/comments/icons";
import { useAuth, type Viewer } from "@/lib/client/auth";
import { canSeeTraffic, loadTraffic, type TrafficRange } from "@/lib/client/studioTraffic";
import { listMyPosts, type StudioPost } from "@/lib/client/studioPosts";
import { formatDate, isTelugu } from "@/lib/text";
import { DayChart } from "./DayChart";
import { LinkBuilder } from "./LinkBuilder";
import { countryName, DEVICE_NAMES, regionName, sourceName } from "./names";
import { RankList, type RankRow } from "./RankList";

const RANGES = [7, 30, 90] as const;
type Range = (typeof RANGES)[number];

type Loaded = { range: Range; data: TrafficRange; posts: StudioPost[] } | { range: Range; failed: true };

/** The site owner's traffic page. Everyone else sees a short note (the rules refuse them anyway). */
export function StudioTraffic() {
  const { viewer } = useAuth();
  if (!viewer) return null;
  if (!canSeeTraffic(viewer.role)) {
    return (
      <section className="max-w-prose">
        <h1 className="text-2xl font-bold text-soil">Traffic</h1>
        <p className="mt-3 leading-relaxed text-ink/80">Visit counts are only for the owner of WeAtBlog.</p>
      </section>
    );
  }
  return <Traffic viewer={viewer} />;
}

function Traffic({ viewer }: { viewer: Viewer }) {
  const [range, setRange] = useState<Range>(30);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([loadTraffic(range), listMyPosts(viewer.uid)]).then(
      ([data, posts]) => active && setLoaded({ range, data, posts }),
      (error) => {
        console.error("loadTraffic failed", error);
        if (active) setLoaded({ range, failed: true });
      },
    );
    return () => {
      active = false;
    };
  }, [range, viewer.uid, attempt]);

  // While another range loads, the last numbers stay, dimmed, so nothing jumps
  const stale = loaded !== null && loaded.range !== range;

  return (
    <section>
      <h1 className="text-2xl font-bold text-soil">Traffic</h1>
      <p className="mt-2 max-w-prose text-sm text-muted">
        Daily totals only: no cookies, no IP addresses, nothing that identifies a visitor.
        {loaded && "data" in loaded && loaded.data.firstDay && ` Counting since ${formatDate(`${loaded.data.firstDay}T12:00:00+05:30`)}.`}
      </p>

      <div className="mt-5 inline-flex rounded-full border border-line p-0.5" role="group" aria-label="Days to show">
        {RANGES.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={range === r}
            onClick={() => setRange(r)}
            className={`h-9 cursor-pointer rounded-full px-4 text-sm font-semibold ${
              range === r ? "bg-leaf text-page" : "text-ink/75 hover:text-leaf"
            }`}
          >
            {r} days
          </button>
        ))}
      </div>

      {!loaded ? (
        <p className="mt-8 flex items-center gap-2 text-muted" role="status">
          <SpinnerIcon /> Loading the counts…
        </p>
      ) : "failed" in loaded ? (
        <div className="mt-8" role="alert">
          <p className="text-ink/80">Couldn&apos;t load the counts. Check your connection and try again.</p>
          <button
            type="button"
            onClick={() => {
              setLoaded(null);
              setAttempt((n) => n + 1);
            }}
            className="mt-2 inline-block cursor-pointer py-2 font-semibold text-leaf underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className={stale ? "opacity-50 transition-opacity" : "transition-opacity"} aria-busy={stale}>
          <Report data={loaded.data} posts={loaded.posts} days={loaded.range} />
        </div>
      )}

      <LinkBuilder posts={loaded && "posts" in loaded ? loaded.posts : []} handle={viewer.handle} />
    </section>
  );
}

const share = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "–");

function Report({ data, posts, days }: { data: TrafficRange; posts: StudioPost[]; days: number }) {
  const s = data.sum;
  const returning = Math.max(s.visitors - s.newVisitors, 0);
  const titles = new Map(posts.map((p) => [p.id, p.title || "Untitled"]));
  const postLabel = (id: string) => titles.get(id) ?? "Another writer's post";

  if (data.total.views === 0) {
    return (
      <p className="mt-8 rounded-sm border border-dashed border-line px-5 py-10 text-center text-muted">
        No visits counted yet. Counting starts once the new version is live and someone opens the blog.
      </p>
    );
  }

  const rows = (map: Record<string, number>, label: (k: string) => string, notes?: Record<string, number>): RankRow[] =>
    Object.entries(map).map(([key, value]) => ({
      key,
      label: label(key),
      value,
      note: notes ? `${notes[key] ?? 0} read` : undefined,
      lang: isTelugu(label(key)) ? "te" : undefined,
    }));

  const postRows: RankRow[] = Object.entries(s.postViews).map(([id, views]) => ({
    key: id,
    label: postLabel(id),
    value: views,
    note: `${s.postVisitors[id] ?? 0} visitors · ${s.postReads[id] ?? 0} read`,
    lang: isTelugu(postLabel(id)) ? "te" : undefined,
  }));

  return (
    <>
      <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Visitors" value={s.visitors} note={`${days} days`} />
        <Stat label="Views" value={s.views} note={s.visitors ? `${(s.views / s.visitors).toFixed(1)} per visitor` : undefined} />
        <Stat label="Reads" value={s.reads} note={s.visitors ? `${share(s.reads, s.visitors)} of visitors` : undefined} />
        <Stat label="Returning" value={returning} note={`${share(returning, s.visitors)} · ${s.newVisitors} new`} />
      </dl>

      <div className="mt-8 rounded-sm border border-line bg-surface/60 px-4 py-4 sm:px-5">
        <DayChart days={data.days} />
      </div>

      <div className="mt-8 grid gap-8 sm:grid-cols-2">
        <RankList
          title="Where they came from"
          rows={rows(s.sources, sourceName, s.sourceReads)}
          empty="No visits in these days."
        />
        <RankList
          title="Campaigns (tagged links)"
          rows={rows(s.campaigns, (k) => k, s.campaignReads)}
          empty="No tagged links used yet. Make one below."
        />
        <RankList title="Countries" rows={rows(s.countries, countryName)} />
        <RankList title="States and regions" rows={rows(s.regions, regionName)} />
        <RankList title="Cities" rows={rows(s.cities, (k) => k)} />
        <RankList title="Devices" rows={rows(s.devices, (k) => DEVICE_NAMES[k] ?? k)} max={3} />
        <RankList title="Browsers" rows={rows(s.browsers, (k) => k)} />
        <RankList title="Top posts (views)" rows={postRows} max={10} empty="No post opened in these days." />
      </div>

      <p className="mt-6 text-xs text-muted">
        All time: {data.total.visitors.toLocaleString("en-IN")} visitors, {data.total.views.toLocaleString("en-IN")} views,{" "}
        {data.total.reads.toLocaleString("en-IN")} reads. &ldquo;Direct&rdquo; includes WhatsApp and most apps, which
        don&apos;t say where a visitor came from: use tagged links to tell them apart.
      </p>
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="rounded-sm border border-line bg-paper/60 px-4 py-3">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="mt-1">
        <span className="block text-2xl font-bold text-ink">{value.toLocaleString("en-IN")}</span>
        {note && <span className="block text-xs text-muted">{note}</span>}
      </dd>
    </div>
  );
}
