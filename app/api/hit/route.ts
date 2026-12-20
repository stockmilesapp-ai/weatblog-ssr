import { after, userAgent, type NextRequest } from "next/server";
import { addCounts, type Increments } from "@/lib/server/trafficStore";
import {
  cleanCampaign,
  cleanCountry,
  cleanHost,
  cleanLabel,
  cleanRegion,
  isPostId,
  MAX_HIT_BYTES,
  sourceOf,
  type Hit,
} from "@/lib/traffic";

/**
 * A page open or a read, from the reader's page (components/traffic/TrafficBeacon). Answers 204 at
 * once and counts afterwards, so the visitor never waits. Only totals are saved: the IP and the
 * full browser string are read here for the moment of the request and never stored.
 */
export async function POST(request: NextRequest) {
  const hit = await readHit(request);
  if (hit) {
    const counts = countsFor(hit, request);
    after(async () => {
      try {
        await addCounts(counts);
      } catch (error) {
        console.error("Counting a visit failed", error);
      }
    });
  }
  return new Response(null, { status: 204 });
}

/** The hit, or null for anything that isn't a real visit from our own pages */
async function readHit(request: NextRequest): Promise<Hit | null> {
  // Our own pages only: a browser always sends Origin with a POST
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return null;
  try {
    if (new URL(origin).host !== host) return null;
  } catch {
    return null;
  }
  if (userAgent(request).isBot) return null;

  const text = await request.text();
  if (text.length > MAX_HIT_BYTES) return null;
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return null;
  }
  if (!body || typeof body !== "object") return null;
  const hit = body as Record<string, unknown>;
  if (hit.kind !== "view" && hit.kind !== "read") return null;
  if (hit.postId !== undefined && !isPostId(hit.postId)) return null;
  if (hit.kind === "read" && !hit.postId) return null;
  const flag = (key: string) => hit[key] === true;
  return {
    kind: hit.kind,
    postId: hit.postId as string | undefined,
    firstToday: flag("firstToday"),
    firstEver: flag("firstEver"),
    firstPostToday: flag("firstPostToday"),
    landing: flag("landing"),
    referrer: cleanHost(hit.referrer),
    utmSource: typeof hit.utmSource === "string" ? hit.utmSource.slice(0, 40) : undefined,
    utmCampaign: typeof hit.utmCampaign === "string" ? hit.utmCampaign.slice(0, 80) : undefined,
  };
}

function countsFor(hit: Hit, request: NextRequest): Increments {
  const host = request.headers.get("host") ?? "";
  const source = sourceOf(hit.utmSource, hit.referrer, host);
  const campaign = cleanCampaign(hit.utmCampaign);
  const post = hit.postId;

  if (hit.kind === "read") {
    // A read keeps the source of the visit it belongs to (the page sends the landing's tags)
    return {
      reads: 1,
      postReads: { [post!]: 1 },
      sourceReads: { [source]: 1 },
      ...(campaign ? { campaignReads: { [campaign]: 1 } } : {}),
    };
  }

  const counts: Increments = { views: 1 };
  if (post) {
    counts.postViews = { [post]: 1 };
    if (hit.firstPostToday) counts.postVisitors = { [post]: 1 };
  }
  if (hit.landing) {
    counts.sources = { [source]: 1 };
    if (campaign) counts.campaigns = { [campaign]: 1 };
  }
  if (hit.firstToday) {
    counts.visitors = 1;
    if (hit.firstEver) counts.newVisitors = 1;

    // Vercel adds where the visitor's internet address is; not there in local development
    const country = cleanCountry(request.headers.get("x-vercel-ip-country"));
    const region = cleanRegion(request.headers.get("x-vercel-ip-country-region"));
    let city: string | null = null;
    try {
      city = cleanLabel(decodeURIComponent(request.headers.get("x-vercel-ip-city") ?? ""));
    } catch {
      city = null;
    }
    counts.countries = { [country ?? "unknown"]: 1 };
    if (country && region) counts.regions = { [`${country}-${region}`]: 1 };
    if (city) counts.cities = { [country ? `${city}, ${country}` : city]: 1 };

    const agent = userAgent(request);
    const device = agent.device.type === "mobile" || agent.device.type === "tablet" ? agent.device.type : "desktop";
    counts.devices = { [device]: 1 };
    counts.browsers = { [cleanLabel(agent.browser.name, 30) ?? "Other"]: 1 };
  }
  return counts;
}
