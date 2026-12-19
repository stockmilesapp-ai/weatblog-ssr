import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `npm run dev:studio` builds into its own folder, so it can run beside a normal `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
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
