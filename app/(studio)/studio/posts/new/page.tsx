import { NewPost } from "@/components/studio/NewPost";

// Studio pages wait for sign-in in the browser before they show, so they can't be instant.
export const instant = false;

export const metadata = { title: "New post" };

export default function NewPostPage() {
  return <NewPost />;
}
