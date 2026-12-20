"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/comments/Avatar";
import { SpinnerIcon } from "@/components/comments/icons";
import { useAuth, type Viewer } from "@/lib/client/auth";
import {
  commentText,
  commentWhen,
  loadStudioOverview,
  postHref,
  type StudioComment,
  type StudioOverview,
} from "@/lib/client/studioComments";
import { canSeeTraffic, loadTraffic } from "@/lib/client/studioTraffic";
import { addTotals, emptyTotals, type TrafficTotals } from "@/lib/traffic";
import { isTelugu } from "@/lib/text";
import { TrafficCard, type TrafficLoad } from "./traffic/TrafficCard";

type Loaded = { uid: string; data: StudioOverview } | { uid: string; failed: true };

/** The studio home. StudioGate shows it only to a signed-in, approved writer. */
export function StudioDashboard() {
  const { viewer } = useAuth();
  return viewer ? <Dashboard viewer={viewer} /> : null;
}

function Dashboard({ viewer }: { viewer: Viewer }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Runs again each time you come back to this page (Next keeps it hidden meanwhile), so the
  // numbers catch up with deletes made elsewhere; the old numbers stay until the new ones arrive.
  useEffect(() => {
    let active = true;
    loadStudioOverview(viewer.uid).then(
      (data) => active && setLoaded({ uid: viewer.uid, data }),
      (error) => {
        console.error("loadStudioOverview failed", error);
        if (active) setLoaded({ uid: viewer.uid, failed: true });
      },
    );
    return () => {
      active = false;
    };
  }, [viewer.uid, attempt]);

  const current = loaded?.uid === viewer.uid ? loaded : null;

  // The site owner also sees visit counts: 30 days, for the card and the posts table
  const admin = canSeeTraffic(viewer.role);
  const [traffic, setTraffic] = useState<{ uid: string; load: TrafficLoad } | null>(null);
  useEffect(() => {
    if (!admin) return;
    let active = true;
    loadTraffic(30).then(
      (data) => active && setTraffic({ uid: viewer.uid, load: { data } }),
      (error) => {
        console.error("loadTraffic failed", error);
        if (active) setTraffic({ uid: viewer.uid, load: { failed: true } });
      },
    );
    return () => {
      active = false;
    };
  }, [admin, viewer.uid, attempt]);
  const trafficLoad = traffic?.uid === viewer.uid ? traffic.load : null;
  const month =
    trafficLoad && "data" in trafficLoad ? trafficLoad.data.days.reduce((a, d) => addTotals(a, d.totals), emptyTotals()) : null;

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-soil">Dashboard</h1>
        <Link
          href="/studio/posts/new"
          className="inline-flex h-10 items-center rounded-full bg-leaf px-5 text-sm font-semibold text-cream no-underline hover:bg-leaf/90"
        >
          New post
        </Link>
      </div>

      {admin && <TrafficCard loaded={trafficLoad} />}

      {!current ? (
        <p className="mt-8 flex items-center gap-2 text-muted" role="status">
          <SpinnerIcon /> Loading your numbers…
        </p>
      ) : "failed" in current ? (
        <div className="mt-8" role="alert">
          <p className="text-ink/80">Couldn&apos;t load the dashboard. Check your connection and try again.</p>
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
        <Overview data={current.data} handle={viewer.handle} month={month} />
      )}
    </section>
  );
}

function Overview({
  data,
  handle,
  month,
}: {
  data: StudioOverview;
  handle: string | null;
  /** The last 30 days of visits, for the site owner only */
  month: TrafficTotals | null;
}) {
  const { posts, comments, answers } = data;
  const published = posts.filter((p) => p.status === "published").length;
  const totalAnswers = [...answers.values()].reduce((a, b) => a + b, 0);

  const byPost = new Map<string, { count: number; last: Date | null }>();
  for (const c of comments) {
    const entry = byPost.get(c.postId);
    // Comments come newest first, so the first one seen is the latest
    if (entry) entry.count++;
    else byPost.set(c.postId, { count: 1, last: c.at });
  }
  const titles = new Map(posts.map((p) => [p.id, p.title || "Untitled"]));

  if (posts.length === 0) {
    return (
      <p className="mt-8 rounded-sm border border-dashed border-line px-5 py-10 text-center text-muted">
        No posts yet. Your first story starts here, and its numbers will show up on this page.
      </p>
    );
  }

  return (
    <>
      <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Published" value={published} />
        <Stat label="Drafts" value={posts.length - published} />
        <Stat label="Comments" value={comments.length} />
        <Stat label="Answers" value={totalAnswers} />
      </dl>

      <h2 className="mt-10 text-lg font-bold text-soil">Posts</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[22rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th scope="col" className="py-2 pe-3 font-semibold">
                Post
              </th>
              {month && (
                <>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">
                    Views <span className="font-normal">30d</span>
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">
                    Reads <span className="font-normal">30d</span>
                  </th>
                </>
              )}
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Comments
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Answers
              </th>
              <th scope="col" className="hidden py-2 ps-3 font-semibold sm:table-cell">
                Last comment
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {posts.map((post) => {
              const stats = byPost.get(post.id);
              const telugu = isTelugu(post.title);
              const view = postHref(post, handle);
              return (
                <tr key={post.id} className="align-top">
                  <td className="py-3 pe-3">
                    <p
                      lang={telugu ? "te" : undefined}
                      className={`line-clamp-2 font-semibold text-ink ${telugu ? "leading-normal" : "leading-snug"}`}
                    >
                      {post.title || <span className="font-normal text-muted italic">Untitled</span>}
                    </p>
                    <p className="mt-1 flex flex-wrap gap-x-3 text-xs">
                      <span className="text-muted">{post.status === "published" ? "Published" : "Draft"}</span>
                      {view && (
                        <Link href={view} target="_blank" className="font-semibold text-leaf underline-offset-4 hover:underline">
                          View<span className="sr-only"> (opens in a new tab)</span>
                        </Link>
                      )}
                      {post.format === "html" && (
                        <Link
                          href={`/studio/posts/${post.id}/edit`}
                          className="font-semibold text-leaf underline-offset-4 hover:underline"
                        >
                          Edit
                        </Link>
                      )}
                    </p>
                  </td>
                  {month && (
                    <>
                      <td className="px-3 py-3 text-right text-ink tabular-nums">
                        {month.postViews[post.id] ?? <span className="text-muted">0</span>}
                      </td>
                      <td className="px-3 py-3 text-right text-ink tabular-nums">
                        {month.postReads[post.id] ?? <span className="text-muted">0</span>}
                      </td>
                    </>
                  )}
                  <td className="px-3 py-3 text-right tabular-nums">
                    {stats ? (
                      <Link
                        href={`/studio/comments?post=${post.id}`}
                        className="font-semibold text-leaf underline underline-offset-4"
                      >
                        {stats.count}
                        <span className="sr-only"> comments: see them</span>
                      </Link>
                    ) : (
                      <span className="text-muted">0</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right text-ink tabular-nums">
                    {answers.get(post.id) ?? <span className="text-muted">0</span>}
                  </td>
                  <td className="hidden py-3 ps-3 text-xs text-muted sm:table-cell">
                    {stats?.last ? commentWhen(stats.last) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-10 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold text-soil">Latest comments</h2>
        {comments.length > 0 && (
          <Link href="/studio/comments" className="text-sm font-semibold text-leaf underline-offset-4 hover:underline">
            All comments
          </Link>
        )}
      </div>
      {comments.length === 0 ? (
        <p className="mt-3 text-muted">No comments on your posts yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {comments.slice(0, 5).map((c) => (
            <RecentComment key={`${c.postId}-${c.id}`} comment={c} postTitle={titles.get(c.postId) ?? "Untitled"} />
          ))}
        </ul>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-sm border border-line bg-paper/60 px-4 py-3">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-bold text-ink tabular-nums">{value.toLocaleString("en-IN")}</dd>
    </div>
  );
}

function RecentComment({ comment, postTitle }: { comment: StudioComment; postTitle: string }) {
  const text = commentText(comment.html);
  return (
    <li className="flex gap-3 py-3">
      <Avatar name={comment.name ?? ""} photo={comment.photo} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="font-semibold text-ink">{comment.name || "Reader"}</span>
          <span className="text-xs text-muted">
            on{" "}
            <Link
              href={`/studio/comments?post=${comment.postId}`}
              lang={isTelugu(postTitle) ? "te" : undefined}
              className="text-leaf underline-offset-4 hover:underline"
            >
              {postTitle}
            </Link>{" "}
            · {commentWhen(comment.at)}
          </span>
        </p>
        <p lang={isTelugu(text) ? "te" : undefined} className="mt-1 line-clamp-2 text-sm leading-relaxed break-words text-ink/85">
          {text}
        </p>
      </div>
    </li>
  );
}
