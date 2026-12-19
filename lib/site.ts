/**
 * The site's public address, for canonical links and share previews (WhatsApp needs full URLs).
 * Set SITE_URL (e.g. https://example.com) where the site is built; the Netlify module sets the real one.
 */
export const SITE_URL = new URL(process.env.SITE_URL || "http://localhost:3000");

export const SITE_NAME = "WeAtBlog";
