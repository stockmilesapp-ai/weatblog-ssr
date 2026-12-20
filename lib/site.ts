/**
 * The site's public address, for canonical links and share previews (WhatsApp needs full URLs).
 * SITE_URL (e.g. https://example.com) wins when set. Without it, on Vercel, the project's
 * production address, which Vercel always provides (VERCEL_PROJECT_PRODUCTION_URL, no https://),
 * so a live page never claims to be on localhost. Locally: localhost.
 */
function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const SITE_URL = new URL(siteUrl());

export const SITE_NAME = "WeAtBlog";

export const SITE_TAGLINE = "From Code to Crops";

export const SITE_DESCRIPTION =
  "From Code to Crops: a software engineer becoming a farmer in Andhra Pradesh, learning in public.";

/** The brand share picture (app/og/site/route.tsx), for pages without one of their own */
export const SITE_SHARE_IMAGE = { url: "/og/site", width: 1200, height: 630, alt: `${SITE_NAME}: ${SITE_TAGLINE}` };
