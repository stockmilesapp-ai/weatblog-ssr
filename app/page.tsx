import Link from "next/link";
import { Fragment } from "react";
import { AdListItem, LIST_AD_AFTER } from "@/components/AdSlot";
import { getRecentPosts } from "@/lib/posts";
import { formatDate } from "@/lib/text";

// Navigations here may wait for the data: its cache is too short for an instant shell.
export const instant = false;

// Minimal home page for v1: the newest stories from all writers. The designed home page comes later.
export default async function HomePage() {
  const stories = await getRecentPosts(20);
  const adAt = Math.min(LIST_AD_AFTER, stories.length);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold text-soil">From Code to Crops</h1>
      <p className="mt-2 max-w-prose leading-relaxed text-muted">
        A software engineer becoming a farmer in Andhra Pradesh, learning in public.
      </p>

      <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-muted">All stories</h2>
      {stories.length === 0 ? (
        <p className="mt-3 text-muted">No published stories yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {stories.map(({ writer, post }, i) => (
            <Fragment key={post.id}>
              {i === adAt && <AdListItem />}
              <li className="py-4">
                <Link
                  href={`/@${writer.handle}/${post.slug}`}
                  lang={post.telugu ? "te" : undefined}
                  className="text-lg font-semibold leading-snug text-leaf underline-offset-4 hover:underline"
                >
                  {post.title}
                </Link>
                <p className="mt-1 text-sm text-muted">
                  <Link href={`/@${writer.handle}`} className="text-ink underline-offset-4 hover:underline">
                    {writer.name}
                  </Link>{" "}
                  · {formatDate(post.publishedAt)} · {post.minutes} min read
                </p>
              </li>
            </Fragment>
          ))}
          {adAt === stories.length && <AdListItem />}
        </ul>
      )}
    </main>
  );
}
