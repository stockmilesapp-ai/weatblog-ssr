# WeAtBlog

## Reading posts with fetch

Use a published story URL directly. No browser, sign-in or JavaScript execution on the page is needed.

```js
const url = "https://weatblog.vercel.app/@veera/post-soqxwh";
const response = await fetch(url, { headers: { Accept: "text/markdown" } });
if (!response.ok) throw new Error(`Post returned HTTP ${response.status}`);
const markdown = await response.text();
```

Clients that cannot set headers can append `.md` to the story path. Both `@` and `%40` work.
See [llms.txt](https://weatblog.vercel.app/llms.txt) for the list of stories.
Ordinary HTML responses include a sanitized copy in `article [data-reader-copy]`.
For posts that build their text in JavaScript, save or publish in Studio to refresh the snapshot.

Run `npm run test:fetch -- https://weatblog.vercel.app` to check the two published sample stories.
Omit the URL to test a local server on port 3000 connected to the same public content.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
