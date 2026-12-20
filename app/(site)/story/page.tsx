import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/comments/Avatar";
import { RouteLine } from "@/components/StoryCard";
import { SITE_NAME, SITE_SHARE_IMAGE } from "@/lib/site";
import { getWriterPage } from "@/lib/posts";

// Navigations here may wait for the data: the writer's cache is too short for an instant shell.
export const instant = false;

const DESCRIPTION =
  "Why WeAtBlog exists: a software engineer learning to farm in Andhra Pradesh, sharing every lesson in English and Telugu.";

export const metadata: Metadata = {
  title: "The WeAtBlog Story",
  description: DESCRIPTION,
  alternates: { canonical: "/story" },
  openGraph: {
    type: "article",
    siteName: SITE_NAME,
    url: "/story",
    title: "The WeAtBlog Story",
    description: DESCRIPTION,
    images: [SITE_SHARE_IMAGE],
  },
  twitter: { card: "summary_large_image" },
};

// The platform's story, not any one writer's page. True facts only: anything new
// (years, companies, numbers) is added only when Veera gives it.
const TRACKS = [
  {
    title: "Farming",
    lead: "From zero to a working farm.",
    text: "Soil testing, crop choices, water, costs and the mistakes in between. Each lesson is written the week I learn it, in English and Telugu.",
  },
  {
    title: "Technology",
    lead: "How real web apps get built.",
    text: "The engineering I do every day: architecture, security, performance and the trade-offs behind them, starting with how this platform was made.",
  },
] as const;

// Only what this app really does today.
const BUILT = [
  {
    title: "Posts designed in code",
    text: "Each post is its own small web page, written in code with a live editor and Tailwind CSS.",
  },
  {
    title: "Safe by design",
    text: "Every post is cleaned on the server, and its style and script stay inside the post.",
  },
  {
    title: "Fast on slow phones",
    text: "Pages are built on the server, so a story appears at once, even on a slow network.",
  },
  {
    title: "Made to be shared",
    text: "Every writer and every story has its own preview card on WhatsApp and social media.",
  },
  {
    title: "English + Telugu",
    text: "Stories can switch language with one tap, so the same lesson reaches readers in the language they think in.",
  },
  {
    title: "Free to run",
    text: "Next.js on Netlify, with Firebase, all on free plans, so the writing stays free to read.",
  },
] as const;

const linkClass = "inline-block py-1 font-semibold text-leaf underline-offset-4 hover:underline";

export default async function StoryPage() {
  const veera = (await getWriterPage("veera"))?.writer;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-10 pb-16">
      <header className="border-b border-soil/20 pb-10">
        <h1 className="text-3xl font-bold leading-tight tracking-tight text-balance text-soil sm:text-4xl">
          From writing code to growing crops.
        </h1>
        <RouteLine className="mt-5 text-base" />
        <p className="mt-5 max-w-prose text-lg leading-relaxed text-ink/80">
          I build software for a living. Now I&apos;m learning to farm 14 acres of black soil back home. Before
          I sow the first seed, I&apos;m learning the soil, the water and the costs, and sharing every lesson
          here.
        </p>
        <Link href="/@veera" className="group mt-6 flex w-fit items-center gap-4 py-1 no-underline">
          <Avatar name={veera?.name ?? "Veera"} photo={veera?.photo ?? null} size="size-14" />
          <span className="flex flex-col">
            <span className="font-semibold text-soil">{veera?.name ?? "Veera"}</span>
            <span className="text-sm text-muted">Software engineer · Farmer in the making</span>
            <span className="text-sm font-semibold text-leaf group-hover:underline group-hover:underline-offset-4">
              Read my stories <span aria-hidden="true">→</span>
            </span>
          </span>
        </Link>
      </header>

      <section aria-labelledby="tracks" className="mt-10">
        <h2 id="tracks" className="text-xl font-bold text-soil">
          Two tracks, one notebook
        </h2>
        <p className="mt-1 text-muted">Pick the one you came for, or follow both.</p>
        <ul className="mt-2 divide-y divide-line">
          {TRACKS.map(({ title, lead, text }) => (
            <li key={title} className="py-5">
              <h3 className="text-lg font-semibold text-soil">{title}</h3>
              <p className="font-medium text-ink">{lead}</p>
              <p className="mt-1 leading-relaxed text-ink/80">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="built" className="mt-10">
        <h2 id="built" className="text-xl font-bold text-soil">
          Built from scratch, by the author
        </h2>
        <p className="mt-1 max-w-prose leading-relaxed text-muted">
          WeAtBlog isn&apos;t a template or a hosted blog service. I designed and built the whole platform
          myself, and it&apos;s the first case study for the technology track.
        </p>
        <ul className="mt-2 divide-y divide-line">
          {BUILT.map(({ title, text }) => (
            <li key={title} className="py-4">
              <h3 className="font-semibold text-ink">{title}</h3>
              <p className="mt-0.5 text-sm leading-relaxed text-ink/80">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="next" className="mt-10 border-t border-soil/20 pt-10">
        <h2 id="next" className="text-xl font-bold text-soil">
          What&apos;s next
        </h2>
        <p className="mt-2 max-w-prose text-lg leading-relaxed text-ink">
          Today WeAtBlog is my personal notebook. It&apos;s built so that any writer can have their own page,
          their own link and their own audience, and it will open to more writers as it grows.
        </p>
        <Link href="/@veera" className={`mt-3 ${linkClass}`}>
          Read my stories <span aria-hidden="true">→</span>
        </Link>
        <p className="mt-3 text-muted">Written between a laptop and a field in Andhra Pradesh.</p>
      </section>

      <footer className="mt-10 border-t border-line pt-6">
        <p className="font-semibold text-soil">— Veera</p>
        <p className="text-sm text-muted">Founder &amp; builder, WeAtBlog</p>
      </footer>
    </main>
  );
}
