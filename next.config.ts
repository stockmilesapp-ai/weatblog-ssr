import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `npm run dev:studio` builds into its own folder, so it can run beside a normal `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // /@veera/some-story.md: the story as Markdown, for AI agents (app/api/md). The page and a
  // route handler can't share the [slug] folder, so the .md address is rewritten to its own route.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/@:handle([a-z0-9_]{3,30})/:slug([a-z0-9-]{1,120})\\.md", destination: "/api/md/:handle/:slug" },
      ],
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
