"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { SpinnerIcon } from "@/components/comments/icons";
import { useAuth } from "@/lib/client/auth";
import { isPostId, loadPostForEdit, type EditablePost } from "@/lib/client/studioPosts";
import { STARTER_SOURCE } from "@/lib/studio/codeTemplates";

// Monaco and the Tailwind compiler are large: they download only when a post opens here
const CodeWorkbench = dynamic(() => import("./editor/CodeWorkbench").then((m) => m.CodeWorkbench), {
  ssr: false,
  loading: () => <Loading text="Loading the editor…" />,
});

type Loaded = { id: string; post: EditablePost } | { id: string; error: string };

/**
 * /studio/posts/{id}/edit: the writer's own Code post in the editor, or a new post (an id not yet
 * in Firestore) starting from the template. StudioGate has checked sign-in.
 */
export function EditPost({ id }: { id: string }) {
  const { viewer } = useAuth();
  const uid = viewer?.uid;
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!uid || !isPostId(id)) return;
    let active = true;
    loadPostForEdit(id, uid, STARTER_SOURCE).then(
      (post) => active && setLoaded({ id, post }),
      (error: unknown) => {
        console.error("loadPostForEdit failed", error);
        if (active) setLoaded({ id, error: error instanceof Error ? error.message : "Couldn't open this post." });
      },
    );
    return () => {
      active = false;
    };
  }, [id, uid]);

  if (!isPostId(id)) return <Problem text="This post link isn't valid." />;
  const current = loaded?.id === id ? loaded : null;
  if (!current) return <Loading text="Opening the post…" />;
  if ("error" in current) return <Problem text={current.error} />;
  if (current.post.post && current.post.post.format !== "html") {
    return <Problem text="This post was written in Write mode. Editing Write posts comes later." />;
  }
  return <CodeWorkbench key={id} initial={current.post} uid={viewer!.uid} handle={viewer!.handle} />;
}

function Loading({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-2 text-muted" role="status">
      <SpinnerIcon /> {text}
    </p>
  );
}

function Problem({ text }: { text: string }) {
  return (
    <section className="max-w-prose">
      <p role="alert" className="leading-relaxed text-ink/80">
        {text}
      </p>
      <Link href="/studio/posts" className="mt-4 inline-block py-1 font-semibold text-leaf underline underline-offset-4">
        ← Back to your posts
      </Link>
    </section>
  );
}
