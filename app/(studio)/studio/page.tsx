// Studio pages wait for sign-in in the browser before they show, so they can't be instant.
export const instant = false;

/** Studio home. Module S2 replaces this with the writer's posts. */
export default function StudioHome() {
  return (
    <section className="max-w-prose">
      <h1 className="text-2xl font-bold text-soil">Your posts</h1>
      <p className="mt-3 leading-relaxed text-ink/80">Your posts will be listed here soon.</p>
    </section>
  );
}
