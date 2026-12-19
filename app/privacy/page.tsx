import type { Metadata } from "next";
import { EmailLink } from "@/components/EmailLink";

const DESCRIPTION = "Plain words about what WeAtBlog keeps, and why.";

export const metadata: Metadata = {
  title: "Privacy",
  description: DESCRIPTION,
  alternates: { canonical: "/privacy" },
  openGraph: { url: "/privacy", title: "Privacy · WeAtBlog", description: DESCRIPTION },
};

// Only what this app does today. Update this page before anything new collects data
// (reader questions and polls are planned).
const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "Reading",
    body: [
      "You can read every story without signing in. WeAtBlog shows no ads and uses no analytics or tracking cookies.",
      "Like any website, our host (Netlify) uses your IP address to send you the pages.",
    ],
  },
  {
    title: "On your device",
    body: [
      "If a story lets you switch between English and Telugu, your choice is saved in your browser, so the next story opens in the same language.",
      "While you sign in to comment, the comment you started is kept in your browser for a moment, so it isn't lost.",
      "Once you sign in, Firebase keeps you signed in on that device until you sign out.",
    ],
  },
  {
    title: "Signing in with Google",
    body: [
      "Readers sign in only to comment. We get your name, email address and profile photo. We never see your Google password.",
    ],
  },
  {
    title: "What other people see",
    body: [
      "When you comment, your Google name and photo appear next to your comment.",
      "Your email address is never shown to anyone, and is not saved with your comments.",
    ],
  },
  {
    title: "Other services",
    body: [
      "Comments are stored in Google Firebase. Profile photos load from Google. Videos inside a story come from YouTube's privacy-enhanced (no-cookie) player.",
    ],
  },
  {
    title: "What we don't do",
    body: [
      "We don't sell, rent or share your email or profile with anyone.",
      "We don't send marketing emails, and we don't use your Google account for ads.",
    ],
  },
  {
    title: "Your comments, your choice",
    body: [
      "You can delete your own comment at any time with the delete button next to it.",
      "Writers can remove comments on their own posts.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-10 pb-16">
      <header className="border-b border-soil/20 pb-8">
        <h1 className="text-3xl font-bold leading-tight tracking-tight text-soil">Privacy</h1>
        <p className="mt-3 max-w-prose text-lg leading-relaxed text-ink/80">
          Plain words about what WeAtBlog keeps, and why.
        </p>
        <p className="mt-2 text-sm text-muted">Last updated December 2026</p>
      </header>

      <div className="divide-y divide-line">
        {SECTIONS.map(({ title, body }) => (
          <section key={title} className="py-6">
            <h2 className="text-xl font-bold text-soil">{title}</h2>
            {body.map((text) => (
              <p key={text} className="mt-2 max-w-prose leading-relaxed text-ink">
                {text}
              </p>
            ))}
          </section>
        ))}

        <section aria-labelledby="contact" className="py-6">
          <h2 id="contact" className="text-xl font-bold text-soil">
            Your data, on request
          </h2>
          <p className="mt-2 max-w-prose leading-relaxed text-ink">
            To delete your account and comments, or to ask what we keep about you, email{" "}
            <EmailLink
              user="veerareddy.obula"
              domain="gmail.com"
              className="font-semibold text-leaf underline underline-offset-4"
            />
            .
          </p>
        </section>

        <section aria-labelledby="changes" className="py-6">
          <h2 id="changes" className="text-xl font-bold text-soil">
            Changes
          </h2>
          <p className="mt-2 max-w-prose leading-relaxed text-ink">
            Before WeAtBlog starts anything new that collects data, such as questions or polls for readers, this
            page will be updated first.
          </p>
        </section>
      </div>
    </main>
  );
}
