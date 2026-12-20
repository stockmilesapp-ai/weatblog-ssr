import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TrafficBeacon } from "@/components/traffic/TrafficBeacon";

/** Every reader page: the site header and footer around the page, and visit counting. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      {children}
      <SiteFooter />
      <TrafficBeacon />
    </>
  );
}
