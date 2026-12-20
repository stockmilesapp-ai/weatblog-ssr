import { StudioTraffic } from "@/components/studio/traffic/TrafficPage";

// Studio pages wait for sign-in in the browser before they show, so they can't be instant.
export const instant = false;

export const metadata = { title: "Traffic" };

export default function StudioTrafficPage() {
  return <StudioTraffic />;
}
