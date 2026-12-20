import { SITE_DESCRIPTION, SITE_TAGLINE } from "@/lib/site";
import { shareImage } from "@/lib/shareImage";

/** The brand share picture, for the home page, the Story and writer pages */
export async function GET() {
  return shareImage({
    title: SITE_TAGLINE,
    subtitle: SITE_DESCRIPTION.replace(/^From Code to Crops:\s*/, "").replace(/^./, (c) => c.toUpperCase()),
    footer: "In English and Telugu",
  });
}
