# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
Next.js 16 (App Router) + React 19 + Tailwind CSS 4, deployed on Netlify (free plan). Data from Firestore (existing project "weatblog"); reader auth (for comments) via Firebase Auth (Google sign-in). Reference implementation for data access and behavior: existing React app repo `weatblog-web` — `src/features/posts` (data access, `PostHtml`, `CustomHtmlView`), `src/features/posts/postScript.ts` (`weatPostRoot`), and `src/features/comments`. Follow its Firestore schema rather than inventing a new one.

Two post formats, rendered differently:
- **Code posts** (format `"html"`): writer-designed HTML with the writer's own Tailwind theme, rendered inside a ShadowRoot, full width, no site title header — never styled by this app.
  - **Readable by agents and text tools:** tools that read a page as text throw away the shadow root's `<template>`, so each code post also carries a plain copy of its words (headings, paragraphs, lists, tables, links; both languages of a bilingual post) in the shadow host's light DOM, under a slot name no post has (`lib/readerCopy.ts`). Browsers never draw it and screen readers don't read it twice. For posts whose own script builds their content in the browser, Save and Publish in the Studio run the post once in a hidden preview, in the writer's browser, and save the finished text as `snapshot` in `body/main` (`components/studio/editor/captureSnapshot.ts`); the copy is made from that, cleaned again on the server. Autosave (drafts only) saves no snapshot. A post saved before this has none until it is saved again; without one, the copy holds the saved HTML only.
  - **Markdown, llms.txt, sitemap, robots:** every post is also plain Markdown at its own address plus `.md` (`/@veera/some-story.md`, a rewrite in `next.config.ts` to `app/api/md`, made from the same plain copy; not indexed, canonical to the page), and each post page links to it (`<link rel="alternate" type="text/markdown">`). `/llms.txt` lists every story with its Markdown link for AI tools (llmstxt.org). `/sitemap.xml` lists the home page, the writers' pages and every story; `/robots.txt` opens everything readers see and closes the studio and `/api/`.
- **Rich-text posts** (Tiptap): rendered with this app's own long-form article typography, under a site-provided header (title, writer avatar + name, date, reading time).

## Users
1. Telugu-speaking farmers in Andhra Pradesh, often on low-cost Android phones with slow networks, reading practical farming lessons (soil, crops).
2. Developers reading frontend/AI tooling posts.

Job to be done: read one long teaching post comfortably on a phone, switch between English and Telugu, and come back for the next lesson in a series.

## Product Purpose
"WeAtBlog" ("We At Blog") is a personal, multi-writer blog by Veera, a software engineer becoming a farmer in Andhra Pradesh, documenting the transition in public. His daughter also writes on the same site. Success means readers — farmers and developers alike — can comfortably follow a long post on a slow phone connection and return for the next one in a series.

## Positioning
"From Code to Crops" — honest, slow, practical learning shared in public. A calm, earthy, trustworthy, warm reading experience; explicitly not a tech-startup look (no gradients, no glossy cards). Feels like a well-made village notebook.

## Operating Context
Multiple writers publish at `/@handle`. Five pages total: home, `/story`, `/privacy`, `/@handle`, `/@handle/[slug]`. Each post page also carries a comments section where signed-in readers (Google sign-in via Firebase Auth) can comment.

## Capabilities and Constraints
- Reader-only for now — but the writer studio (editor, dashboard) is planned to move into this app later, so the design system must be able to grow into app/editor UI, not just reading pages. Design accordingly rather than building a reading-only system that would need to be redone.
- Netlify free plan — a durable hosting/cost constraint.
- Mobile-first, designed primarily for a 375px viewport.
- Must stay fast and light: minimal JS, no heavy animations, no web fonts except the existing Pacifico logo.
- Bilingual, but only within post content: posts carry their own EN/Telugu toggle. Site chrome (nav, labels, comments UI) stays English only. Generous line-height needed for Telugu script readability where it appears.
- No Google ads: they would spoil the calm reading frame. The one promo is the writer's own story card after each post. Reader polls and questions inside posts are planned (interactive blocks).
- Code-post content styling is strictly out of scope for this app's design system — only the surrounding frame (nav, layout, chrome) is designed for those. Rich-text (Tiptap) posts, by contrast, need a first-class long-form article typography system owned by this app (headings, body, lists, blockquotes, images, code blocks, etc., legible in both English and Telugu).

## Brand Commitments
Name: WeAtBlog ("We At Blog"). Existing Pacifico-font logo (only web font permitted). Locked brand colors: soil `#6b4423`, leaf `#3f7d3a`, cream `#faf6ef`. Light theme only — no dark mode, no theme switcher (the old app's `ThemeSelect` is intentionally dropped); cream background throughout. Site chrome (header, nav, buttons, labels like "All stories", comments UI) is English only — only post content is bilingual, with posts carrying their own EN/Telugu toggle inside the post.

## Evidence on Hand
Existing Firestore project named "weatblog" holds post data. Existing React app repo `weatblog-web` is the reference implementation for data access, post rendering (`src/features/posts`, `PostHtml`, `CustomHtmlView`, `postScript.ts`/`weatPostRoot`), and comments (`src/features/comments`). It is checked out at `../weatblog`: read it for reference only, never edit files there. Posts have no series or order field, and comments have no replies. No other demos, press, or testimonials.

## Product Principles
1. Readability over decoration — big, legible text and generous spacing, especially for Telugu.
2. Respect the connection — minimal JS and asset weight for low-end Android on slow networks.
3. Never touch writer content — the app styles only the frame; posts render their own design untouched inside a ShadowRoot.
4. Calm and earthy, not corporate — soil/leaf/cream palette, no startup gloss.
5. Built for a series — design supports returning readers moving lesson to lesson.

## Accessibility & Inclusion
WCAG AA required. Post content (not site chrome) supports English/Telugu with typography suited to Telugu script.
