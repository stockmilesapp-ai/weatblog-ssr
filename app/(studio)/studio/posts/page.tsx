import { StudioPosts } from "@/components/studio/PostList";

// Studio pages wait for sign-in in the browser before they show, so they can't be instant.
export const instant = false;

export const metadata = { title: "Your posts" };

export default function StudioPostsPage() {
  return <StudioPosts />;
}
