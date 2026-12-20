import { StudioDashboard } from "@/components/studio/Dashboard";

// Studio pages wait for sign-in in the browser before they show, so they can't be instant.
export const instant = false;

// absolute: the studio layout's title template reaches only the pages below it, not this one
export const metadata = { title: { absolute: "Dashboard · Studio · WeAtBlog" } };

export default function StudioHome() {
  return <StudioDashboard />;
}
