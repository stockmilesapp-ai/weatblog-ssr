---
name: WeAtBlog
description: From Code to Crops. A calm, earthy reading frame for long teaching posts on a slow phone.
colors:
  cream: "#faf6ef"
  paper: "#f3ecdf"
  soil: "#6b4423"
  leaf: "#3f7d3a"
  ink: "#1f1a14"
  muted: "#6b5b4a"
  line: "#e6dccb"
typography:
  logo:
    fontFamily: "Pacifico, cursive"
    fontSize: "1.25rem"
    fontWeight: 400
    letterSpacing: "1px"
  display:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Noto Sans Telugu, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Noto Sans Telugu, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.4
  title:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Noto Sans Telugu, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.375
  body:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Noto Sans Telugu, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
  meta:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Noto Sans Telugu, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Noto Sans Telugu, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.33
rounded:
  sm: "4px"
  full: "9999px"
spacing:
  gutter: "16px"
  row: "20px"
  section: "40px"
  page-top: "40px"
  page-bottom: "64px"
components:
  story-title-link:
    textColor: "{colors.leaf}"
    typography: "{typography.title}"
  section-heading:
    textColor: "{colors.soil}"
    typography: "{typography.headline}"
  story-card:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.sm}"
  avatar:
    rounded: "{rounded.full}"
  site-header:
    backgroundColor: "{colors.cream}"
    height: "56px"
---

# Design System: WeAtBlog

## Overview
**Creative North Star: "The Village Notebook"**

A well-made notebook kept by someone learning in public: plain paper, brown ink for headings, a green pencil for the things you can follow. Nothing on the page is there to impress. It is there so a farmer on a low-cost Android phone, or a developer on a laptop, can read one long lesson to the end and find the next one.

The app owns only the frame. Code posts bring their own design and render untouched in a shadow root, edge to edge; the frame around them (header, back link, story card, writer card, story lists, comments, footer) stays quiet so the writer's page leads. Depth comes from rules and a slightly deeper paper tone, never from shadows. The one decorative voice is the Pacifico logo.

Rejected on purpose: startup gloss (gradients, glossy cards, glass), dark mode, web fonts beyond the logo, and eyebrow labels over headings.

**Key Characteristics:**
- Flat cream ground, one column, at most 48rem wide.
- Soil for headings and rules, leaf for anything you can tap.
- One system sans for English and Telugu, with more line height for Telugu.
- Hairline rules and a paper tone instead of cards and shadows.
- No ads. The only promo is the writer's own story, in the paper tone.

## Colors
Earth tones from the field: cream paper, soil brown, leaf green, and a warm near-black ink. Light theme only.

### Primary
- **Leaf** (#3f7d3a): links, story titles, the focus ring, text selection tint. Everything a reader can tap, and nothing else.

### Secondary
- **Soil** (#6b4423): page and section headings, the logo, and the stronger rules under page headers (soil at 20% opacity).

### Neutral
- **Cream** (#faf6ef): the page ground everywhere, including the sticky header.
- **Paper** (#f3ecdf): a step deeper than cream, only for the Story card, the one promo space.
- **Ink** (#1f1a14): body text; excerpts use ink at 80%.
- **Muted** (#6b5b4a): dates, reading time, handles, labels. Passes AA on cream.
- **Line** (#e6dccb): hairline dividers between rows, the header and footer edges, frame borders.

### Named Rules
**The Leaf Means Tap Rule.** Leaf is reserved for interactive text. A leaf word that does nothing is a bug.

**The No Gloss Rule.** No gradients, glows or glass anywhere in the frame. If something needs separating, use a line or the paper tone.

## Typography
**Body and headings:** the system sans stack with Noto Sans Telugu in it, so English and Telugu share one voice and cost no download. **Logo:** Pacifico, self-hosted, used only for the "WeAt Blog" wordmark in the header and footer.

### Hierarchy
- **Display** (700, 30px, 1.25, tracking -0.025em, balanced): one per page: "From Code to Crops" on home, the writer's name on their page.
- **Headline** (700, 20px): section headings such as "All stories" and "More from {writer}".
- **Title** (600, 18px, 1.375; 1.5 when the title is Telugu): story titles in lists and the Next lesson link.
- **Body** (400, 16px, 1.625): intro lines (18px on home) and excerpts, clamped to two lines in lists.
- **Meta** (400, 14px, muted): date · minutes, handles, "Written by".
- **Label** (400, 12px, muted): the "Next lesson" marker.

**The Telugu Breathes Rule.** Any title marked `lang="te"` gets line height 1.5, not the English 1.375, because Telugu vowel signs need the room.

## Layout
- One centred column, max width 48rem (768px), with a 16px gutter. Designed first for a 375px phone.
- Page rhythm: 40px above the page header, 32px below it to its rule, 40px between sections, 64px at the bottom before the footer.
- Story rows have 20px above and below, separated by hairline rules. Lists hold stories only, with no banners.
- A post page has no site title header: the back link, then the writer's own design full width, then the frame continues in the column.
- The header is sticky and 56px tall, so a post's "#section" links can leave room for it.

## Elevation & Depth
Flat by rule. There are no `box-shadow` values in the frame. Separation comes from hairline rules (line), a stronger soil-tinted rule under page headers, and the paper tone for the Story card.

## Shapes
- Square-cornered by default. The Story card uses a gently rounded 4px corner.
- Avatars are full circles with a hairline ring.
- Comment controls (outside this document's scope) use pill-rounded buttons.

## Components

### Site header
Quiet and always there. Cream, sticky, 56px, a hairline bottom rule, the Pacifico logo in soil linking home, and a small leaf "Story" link on the right.

### Story row (`StoryItem`)
The unit of every list. Optional byline (24px avatar and the writer's name, linking to their page) on lists with several writers; the title in leaf; a two-line excerpt in ink at 80%; then date · minutes in muted. One-line titles get 2px of padding so they stay at least 24px tall to tap.

### Story card (`StoryCard`)
The one promo on the site, in place of an ad, after each post and before the writer card. A paper-toned panel with a hairline border and 4px corners: "The WeAtBlog Story" in soil, "From writing code to growing crops.", the New York City to Andhra Pradesh route as a dashed line with a drawn plane, and a leaf "Read the story →". The whole card is one link, to `/story`.

### Story page (`/story`)
The platform's story in the same quiet frame: a display headline, the route line, Veera's intro and avatar link, then ruled lists ("Two tracks, one notebook", "Built from scratch") instead of card grids, "What's next", and a signature. True facts only.

### Writer card (`WriterCard`)
The handshake after a post. A hairline rule above, a 48px avatar, "Written by", the name in soil, and "All stories →" in leaf.

### Next lesson (`NextLesson`)
The way to the next part of a series. Soil-tinted rules above and below, the "Next lesson" label, then the title in leaf with an arrow. Hidden on the writer's newest post.

### Writer header
A 64px avatar beside the writer's name in display type, with "@handle · N stories" in muted, and a soil-tinted rule below.

### Site footer
A full-width hairline rule, then the Pacifico wordmark with "From Code to Crops", and "All stories" and "Story" links. Links only to pages that exist.

### Focus and selection
Keyboard focus is a 2px leaf outline with a 2px offset on every focusable element. Selected text is tinted leaf at 22% with ink text.

## Do's and Don'ts

### Do:
- **Do** use leaf (#3f7d3a) only for things a reader can tap.
- **Do** separate rows with line (#e6dccb) hairlines and page headers with soil at 20%.
- **Do** give Telugu titles line height 1.5.
- **Do** keep tap targets at least 24px tall.
- **Do** keep promotion to the one Story card after a post; never between stories or inside a post.
- **Do** keep the frame out of code posts: their markup and CSS render untouched in their shadow root.

### Don't:
- **Don't** add shadows, gradients, glass or cards to the frame.
- **Don't** load any web font other than the Pacifico logo.
- **Don't** put an eyebrow label above a heading.
- **Don't** add a dark mode or theme switcher.
- **Don't** link to pages that don't exist yet (such as Privacy) from the header or footer.
