import { NotFoundMessage } from "@/components/NotFoundMessage";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

/** A URL that matches no route at all: the root layout has no site header, so add it here. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <NotFoundMessage />
      <SiteFooter />
    </>
  );
}
