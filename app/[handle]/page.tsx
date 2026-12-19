import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { AdListItem, LIST_AD_AFTER } from "@/components/AdSlot";
import { getWriterPage, listPostParams, parseHandle } from "@/lib/posts";
import { formatDate } from "@/lib/text";

// The page reads the URL to find the writer, so it may wait for the data. Without this,
// Netlify's on-request prerender of a handle not built ahead of time fails with a blank 500.
export const instant = false;

// Minimal writer page for v1, so the post page's back link works. The designed writer home comes later.
export async function generateStaticParams() {
  const handles = new Set((await listPostParams()).map((p) => p.handle));
  return [...handles].map((handle) => ({ handle }));
}

async function load(params: PageProps<"/[handle]">["params"]) {
  const handle = parseHandle((await params).handle);
  return handle ? getWriterPage(handle) : null;
}

export async function generateMetadata({ params }: PageProps<"/[handle]">): Promise<Metadata> {
  const page = await load(params);
  if (!page) return { title: "Not available" };
  const { writer } = page;
  const description = `Stories by ${writer.name} on WeAtBlog.`;
  return {
    title: `${writer.name} (@${writer.handle})`,
    description,
    alternates: { canonical: `/@${writer.handle}` },
    openGraph: { type: "profile", url: `/@${writer.handle}`, title: writer.name, description },
  };
}

export default async function WriterPage({ params }: PageProps<"/[handle]">) {
  const page = await load(params);
  if (!page) notFound();
  const { writer, posts } = page;
  const adAt = Math.min(LIST_AD_AFTER, posts.length);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold text-soil">{writer.name}</h1>
      <p className="mt-1 text-sm text-muted">@{writer.handle}</p>

      <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-muted">All stories</h2>
      {posts.length === 0 ? (
        <p className="mt-3 text-muted">No published stories yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {posts.map((post, i) => (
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
                  {formatDate(post.publishedAt)} · {post.minutes} min read
                </p>
              </li>
            </Fragment>
          ))}
          {adAt === posts.length && <AdListItem />}
        </ul>
      )}
    </main>
  );
}
