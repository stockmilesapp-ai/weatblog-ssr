import Link from "next/link";

/** Shown for wrong links and for posts that were unpublished or never existed. */
export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16">
      <h1 className="text-2xl font-bold text-soil">This page isn’t available</h1>
      <p className="mt-3 max-w-prose leading-relaxed text-muted">
        The link may be wrong, or the writer may have unpublished this post.
      </p>
      <Link href="/" className="mt-6 inline-block font-semibold text-leaf underline underline-offset-4">
        Go to WeAtBlog home
      </Link>
    </main>
  );
}
