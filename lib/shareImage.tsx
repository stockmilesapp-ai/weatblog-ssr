// Share pictures for WhatsApp, Facebook, LinkedIn and X: 1200 × 630 cards in the site's colours.
// Drawn on the server by next/og, with Noto Sans and the logo's Pacifico from Google Fonts.
// next/og can't join Telugu letters (conjuncts and vowel signs come apart), so callers never
// pass Telugu text: see hasTelugu.
import { ImageResponse } from "next/og";
import { SITE_TAGLINE, SITE_URL } from "@/lib/site";

export const SHARE_SIZE = { width: 1200, height: 630 };

const CREAM = "#faf6ef";
const SOIL = "#6b4423";
const LEAF = "#3f7d3a";
const INK = "#1f1a14";
const MUTED = "#6b5b4a";
const LINE = "#e6dccb";

/** One Google font, cut down to `text`, as TrueType (what next/og reads). Null if it can't load. */
async function googleFont(family: string, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`)
    ).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

const LOGO = "WeAt Blog";

export type ShareCard = {
  /** The big line: a post title, or the site tagline */
  title: string;
  /** A quieter line under it */
  subtitle?: string;
  /** Small line at the bottom right, e.g. "@veera · 15 min read" */
  footer?: string;
};

/** Any Telugu letter: such text can't go in a picture */
export const hasTelugu = (text: string) => /[\u0C00-\u0C7F]/.test(text);

/** The card as a PNG response, cached by browsers and Vercel's CDN for a day */
export async function shareImage({ title, subtitle, footer }: ShareCard) {
  // Each font cut down to the letters it draws. Pacifico only for the logo; Noto Sans for the rest
  // (Telugu letters, which it lacks, then come from Noto Sans Telugu via next/og)
  const text = [SITE_TAGLINE, title, subtitle, footer, SITE_URL.host].filter(Boolean).join(" ");
  const [pacifico, regular, bold] = await Promise.all([
    googleFont("Pacifico", LOGO),
    googleFont("Noto+Sans:wght@400", text),
    googleFont("Noto+Sans:wght@700", title),
  ]);
  const fonts = [
    ...(pacifico ? [{ name: "Pacifico", data: pacifico, weight: 400 as const, style: "normal" as const }] : []),
    ...(regular ? [{ name: "Noto Sans", data: regular, weight: 400 as const, style: "normal" as const }] : []),
    ...(bold ? [{ name: "Noto Sans", data: bold, weight: 700 as const, style: "normal" as const }] : []),
  ];
  // Long titles step down so they stay within three lines
  const size = title.length > 70 ? 54 : title.length > 40 ? 64 : 76;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: CREAM,
          fontFamily: regular ? "Noto Sans" : undefined,
          padding: "64px 72px",
          borderBottom: `18px solid ${LEAF}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontFamily: pacifico ? "Pacifico" : undefined, fontSize: 48, color: SOIL }}>
            {LOGO}
          </div>
          {title !== SITE_TAGLINE && (
          <div
            style={{
              display: "flex",
              fontSize: 26,
              color: SOIL,
              border: `2px solid ${LINE}`,
              borderRadius: 999,
              padding: "8px 22px",
              background: "#ffffff",
            }}
          >
            {SITE_TAGLINE}
          </div>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontSize: size,
              lineHeight: 1.15,
              color: INK,
              fontWeight: 700,
              letterSpacing: -1,
            }}
          >
            {title}
          </div>
          {subtitle && (
            <div style={{ display: "flex", marginTop: 24, fontSize: 30, lineHeight: 1.4, color: MUTED }}>{subtitle}</div>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: MUTED }}>
          <div style={{ display: "flex" }}>{SITE_URL.host}</div>
          {footer && <div style={{ display: "flex" }}>{footer}</div>}
        </div>
      </div>
    ),
    {
      ...SHARE_SIZE,
      fonts: fonts.length ? fonts : undefined,
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
    },
  );
}
