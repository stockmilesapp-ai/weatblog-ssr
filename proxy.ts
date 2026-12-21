import Negotiator from "negotiator";
import { NextResponse, type NextRequest } from "next/server";

const HTML = "text/html; charset=utf-8";
const MARKDOWN = "text/markdown; charset=utf-8";

/** Serve the existing Markdown export at the story URL when the client prefers it. */
export function proxy(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") return NextResponse.next();
  const accept = request.headers.get("accept") ?? "";
  const preferred = new Negotiator({ headers: { accept } }).mediaType([HTML, MARKDOWN]);
  if (preferred !== MARKDOWN) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = url.pathname.replace(/^\/(?:@|%40)/, "/api/md/");
  return NextResponse.rewrite(url);
}

// Skip ordinary browser navigation, wildcard fetches and Next.js client transitions.
export const config = {
  matcher: [
    {
      source: "/:writer((?:@|%40)[a-z0-9_]{3,30})/:slug([a-z0-9-]{1,80})",
      has: [{ type: "header", key: "accept", value: ".*/[mM][aA][rR][kK][dD][oO][wW][nN].*" }],
      missing: [{ type: "header", key: "rsc" }],
    },
  ],
};
