import Link from "next/link";

// Studio pages wait for sign-in in the browser before they show, so they can't be instant.
export const instant = false;

export const metadata = { title: "Edit post" };

/** Module S3 replaces this with the Code editor. */
export default function EditPost() {
  return (
    <section className="max-w-prose">
      <h1 className="text-2xl font-bold text-soil">The editor is coming next</h1>
      <p className="mt-3 leading-relaxed text-ink/80">
        Editing posts arrives in the next step of the new studio. Your post hasn&apos;t changed.
      </p>
      <Link href="/studio" className="mt-6 inline-block py-1 font-semibold text-leaf underline underline-offset-4">
        ← Back to your posts
      </Link>
    </section>
  );
}
