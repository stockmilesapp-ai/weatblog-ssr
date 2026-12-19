import { EditPost } from "@/components/studio/EditPost";

// Studio pages wait for sign-in in the browser before they show, so they can't be instant.
export const instant = false;

export const metadata = { title: "Edit post" };

export default async function EditPostPage({ params }: PageProps<"/studio/posts/[id]/edit">) {
  const { id } = await params;
  return <EditPost id={id} />;
}
