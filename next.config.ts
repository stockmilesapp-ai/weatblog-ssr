import type { NextConfig } from "next";

// Some HTTP clients escape the @ in /@writer/story before sending the request.
const postPaths = ["@", "%40"].map((prefix) => `/${prefix}:handle([a-z0-9_]{3,30})/:slug([a-z0-9-]{1,80})`);

const nextConfig: NextConfig = {
  // `npm run dev:studio` builds into its own folder, so it can run beside a normal `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // Only the separate .md URL should be marked noindex. The normal URL can serve
  // either HTML or Markdown, so caches must distinguish the Accept headers.
  async headers() {
    return postPaths.flatMap((source) => [
      { source, headers: [{ key: "Vary", value: "Accept" }] },
      { source: `${source}\\.md`, headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ]);
  },
  async rewrites() {
    return {
      beforeFiles: postPaths.map((source) => ({
        source: `${source}\\.md`,
        destination: "/api/md/:handle/:slug",
      })),
    };
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": [
        // `import css from "tailwindcss/index.css?raw"`: the file as a string, for the studio's
        // in-browser Tailwind compiler. Turbopack has no built-in ?raw, so this rule adds it.
        // First, so it decides the type before the Tailwind loader below sees the file.
        { condition: { query: /[?&]raw(?=&|$)/ }, type: "text" },
        { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
      ],
    },
  },
};

export default nextConfig;
