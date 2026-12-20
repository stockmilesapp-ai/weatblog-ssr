import { StudioComments } from "@/components/studio/CommentsAdmin";

// Studio pages wait for sign-in in the browser before they show, so they can't be instant.
export const instant = false;

export const metadata = { title: "Comments" };

export default function StudioCommentsPage() {
  return <StudioComments />;
}
