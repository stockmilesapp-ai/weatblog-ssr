---
name: WeAtBlog
description: From Code to Crops. A calm, earthy reading frame for long teaching posts on a slow phone.
colors:
  cream: "#faf6ef"
  paper: "#f3ecdf"
  soil: "#6b4423"
  leaf: "#2e693e"
  ink: "#1f1a14"
  muted: "#6b5b4a"
  line: "#e6dccb"
  category-1: "#2e693e"
  category-2: "#345d94"
  category-3: "#904c15"
  category-4: "#70439b"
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
  lg: "8px"
  xl: "12px"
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
  story-tile:
    backgroundColor: "#ffffff"
    rounded: "{rounded.xl}"
    padding: "20px (24px from 640px)"
  category-pill:
    backgroundColor: "#ffffff"
    rounded: "{rounded.full}"
    typography: "{typography.label}"
  home-control:
    backgroundColor: "#ffffff"
    rounded: "{rounded.lg}"
    height: "40px"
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

The app owns only the frame. Code posts bring their own design and render untouched in a shadow root, edge to edge; the frame around them (header, back link, comments, writer card, story lists, footer) stays quiet so the writer's page leads. Depth comes from hairline rules. The one decorative voice is the Pacifico logo.

**Story lists are the exception.** The home page shows stories as a grid of white cards in mixed sizes, like a magazine page without photos, with a category filter and a sort order above them; "More from {writer}" under a post and the writer page use the same cards, all one size. Each category has its own colour. Everything else stays flat and ruled.

Rejected on purpose: startup gloss (gradients, glossy cards, glass), web fonts beyond the logo, and eyebrow labels over headings.

**Key Characteristics:**
- Flat cream ground. Reading pages are one column, at most 48rem wide; the home page and writer page grids are up to 72rem.
- Soil for headings and rules, leaf for anything you can tap.
- One system sans for English and Telugu, with more line height for Telugu.
- Hairline rules instead of cards and shadows, except the story cards in story lists.
- Four category colours, always written next to the category's name.
- No ads and no promos. The platform's story is reached from the Story pill beside the logo.

## Colors
Earth tones from the field: cream paper, soil brown, leaf green, and a warm near-black ink. Day uses cream paper. Night uses forest charcoal (#151b18), warm ink (#f2eee4) and leaf (#98d7a2).

### Primary
- **Leaf** (#2e693e): links, story titles, the focus ring, text selection tint. Everything a reader can tap, and nothing else.

### Secondary
- **Soil** (#6b4423): page and section headings, the logo, and the stronger rules under page headers (soil at 20% opacity).

### Neutral
- **Cream** (#faf6ef): the page ground everywhere, including the sticky header.
- **Paper** (#f3ecdf): a step deeper than cream. Not in use since the Story card was removed from post pages; kept in the palette for a future quiet panel.
- **Ink** (#1f1a14): body text; excerpts use ink at 80%.
- **Muted** (#6b5b4a): dates, reading time, handles, labels. Passes AA on cream.
- **Line** (#e6dccb): hairline dividers between rows, the header and footer edges, frame borders, the ring around story cards and home controls.
- **White** (#ffffff): story cards, category pills and the home page controls, so they sit just above the cream.

### Category colours
Category accents adapt to each theme. Use the CSS variables in app/globals.css.
- **Category 1, leaf** (#2e693e), **Category 2, blue** (#345d94), **Category 3, clay** (#904c15), **Category 4, violet** (#70439b), in this fixed order.
- A category gets the next colour by when it was first used (its oldest post), so a new category never repaints the existing ones, and filtering or sorting never changes a colour (`lib/categoryColors.ts`).
- A fifth category, and posts without one ("Other"), use **muted** (#6b5b4a). Never generate a new hue.

### Named Rules
**The Leaf Means Tap Rule.** Leaf is reserved for interactive text. A leaf word that does nothing is a bug. The one exception is category colour 1: inside a category pill or dot, leaf names a category, and the pill always carries its name.

**The Name Beside The Colour Rule.** A category colour never appears alone: the pill, the filter and the group headings always write the category's name next to its colour.

**The No Gloss Rule.** No gradients, glows or glass anywhere in the frame. If something needs separating, use a line or the paper tone.

## Typography
**Body and headings:** the system sans stack with Noto Sans Telugu in it, so English and Telugu share one voice and cost no download. **Logo:** Pacifico, self-hosted, used for the "WeAt Blog" wordmark in the header and footer, and for the faint category word on the home page's feature card (from tablet width up).

### Hierarchy
- **Display** (700, 30px, 1.25, tracking -0.025em, balanced): one per page, such as the writer's name on their page. The home page has no visible display heading: its h1 ("WeAtBlog: From Code to Crops") is for screen readers only, so the stories start right under the header.
- **Headline** (700, 20px): section headings such as "All stories" and "More from {writer}".
- **Title** (600, 18px, 1.375; 1.5 when the title is Telugu): story titles in lists and the Next lesson link. On home cards the title is soil, not leaf, because the whole card is the link; the feature card's title is 24px (30px from tablet width).
- **Body** (400, 16px, 1.625): intro lines and excerpts, clamped to two lines in lists. On home cards the clamp depends on the card's size; Telugu excerpts there get line height 2.
- **Meta** (400, 14px, muted): date · minutes, handles, "Written by".
- **Label** (400, 12px, muted): the "Next lesson" marker.

**The Telugu Breathes Rule.** Any title marked `lang="te"` gets line height 1.5, not the English 1.375, because Telugu vowel signs need the room.

## Layout
- One centred column, max width 48rem (768px), with a 16px gutter. Designed first for a 375px phone.
- The home page, the writer page, header and footer are up to 72rem (1152px) wide, so the logo lines up with the card grid. Reading pages keep their 48rem column inside them.
- The home grid: 1 column on phones, 2 from 640px, 3 from 1024px, with 16px gaps and rows at least 200px tall, packed densely so gaps only appear in the last row.
- Page rhythm: 40px above the page header, 32px below it to its rule, 40px between sections, 64px at the bottom before the footer. The home page has no page header: "All stories" sits 24px under the site header.
- Story lists hold stories only, with no banners.
- A post page has no site title header: the back link, then the writer's own design full width, then the frame continues in the column.
- The header is sticky and 56px tall, so a post's "#section" links can leave room for it.

## Elevation & Depth
Flat by rule, with two exceptions in story lists. Separation comes from hairline rules (line) and a stronger soil-tinted rule under page headers.
- **Story cards** rest flat with a hairline ring and lift on hover with one soft, offset shadow (`0 8px 24px -12px`, ink at 25%), eased out over 200ms. The floating action bar on post pages wears the same shadow, as it floats over the post.
- **The category dropdown panel** floats above the cards with a soft shadow (`0 12px 32px -12px`, ink at 30%).
No other shadows anywhere.

## Shapes
- Square-cornered by default.
- Story cards and the dropdown panel use 12px corners; the home controls use 8px; category pills are full pills.
- Avatars are full circles with a hairline ring.
- Comment controls (outside this document's scope) use pill-rounded buttons.

## Components

### Site header
Quiet and always there. Cream, sticky, 56px, a hairline bottom rule, the Pacifico logo in soil linking home, and on the right the "We Farm At" button, then a small leaf "Story" link. The We Farm At button is solid ledger navy (#1f4e79 in Day, #a9cdf2 with #0f2740 text in Night), 36px tall (40px on touch), with "We" and "At" at 12px semibold and "Farm" at 16px extra-bold. Hover darkens it in Day and lightens it in Night; pressing darkens it and shrinks it to 96% for a moment; on any We Farm At page it gets a 2px ledger ring with a 2px gap and aria-current. Ledger navy belongs to this section only. At the far right, one 40px Appearance button shows the theme in use (sun in Day, moon in Night, with a small chevron from tablet width) and opens a small menu of System, Day and Night, the current one in leaf with a tick. The menu is a surface panel with a line ring, no shadow. Escape, a tap outside or a choice closes it; arrow keys move between choices. The Studio keeps the three choices side by side in its toolbar.

### Category pill
A small white pill with a 1px ring, 12px semibold text, and "Category:" for screen readers only. In story rows: leaf text with a leaf ring at 30%. On home cards: the category's colour for the text and a 6px dot, with a ring of that colour at 35%. A post without a category says "Other".

### Story grid (`StoryGrid`, home page, "More from" and the writer page)
Stories as white cards in four sizes, set by a card's place in the list, never by its content, so the layout stays stable while filtering:
- **Feature** (the first story; 2 columns × 2 rows): a 32px avatar, the large title, up to 6 lines of excerpt, the card tinted 7% with its category colour, and the category's name in Pacifico, faint (13% opacity), bottom right, sized to the card. The faint word is hidden on phones.
- **In this story** (feature card, from 640px, where it is two rows tall): under the excerpt, a small muted uppercase label and up to 5 of the story's section headings (its h2s, or h3s when it has fewer than three), one line each, cut off with "…", each after a 6px dot in the category colour. Only what the page shows first: the other language of a bilingual post and anything hidden by default are left out. A story with fewer than three headings shows up to 6 lines of its opening text instead, in ink at 70%. Only the 6 newest stories have one; a story that becomes the feature after a filter or sort shows its excerpt alone.
- Then a repeating pattern of **Standard** (1 × 1, 3 lines of excerpt), **Wide** (2 × 1, 2 lines) and **Tall** (1 × 2, up to 9 lines): standard, standard, wide, standard, tall, standard, standard, wide.
- On phones every card is full width; only the text length differs.
- Every card: 20px padding (24px from 640px), then the writer (its own link, above the card link), the title in soil as the card's one link, stretched over the whole card, the excerpt in ink at 80%, then the category pill and date · minutes pinned to the bottom, with the counts at the right end of that line.
- **Counts:** an eye with all-time views and a heart with likes, at the right end of the bottom line, in ink at 80%, semibold, with tabular figures; 16px line icons (20px on the feature card, whose counts are also 16px text). Rounded ("50", "1.2k", "15.6k"); screen readers hear the whole numbers once ("1,234 views, 12 likes"). Each count shows from 1 and is left out at 0, never "0". When the line is full they wrap to the next line and stay on the right.
- **One writer's stories** (the writer page, and "More from {writer}" under a post): every card Standard, 1 column on phones and 2 from 640px, without the writer line, since the page already names them. Keyboard focus outlines the whole card in leaf.
- Under "Category A–Z" each category gets its own heading (a colour dot and the name in soil) and its own grid, starting with a feature card; card titles step down to h4.

### Home controls (`StoryBrowser`, `CategorySelect`)
Above the grid: "All stories" with the story count beside it ("3 stories", or "Showing 2 of 3", announced politely), and two 40px white controls with a line ring that turns leaf on hover. On computers and tablets they share one row, heading left and controls right. On phones the heading and count share a line (count on the right), and below it the two controls sit side by side, half the width each, without their "Category:" and "Sort:" prefixes (screen readers still hear them); a long choice is cut off with "…".
- **Category:** a button reading "Category: All categories", or the chosen names ("Farming, Devotional"), or "3 categories". It opens a panel of checkboxes, each with the category's dot, name and story count, and "Show all" and a leaf "Done" button. Escape, a click outside, or tabbing out closes it; Escape returns focus to the button.
- **Sort:** a native select named "Sort stories": Newest (default), Oldest, Category A–Z ("Other" last) and Most viewed. Most viewed orders by all-time views; the cards show the counts.
- Both choices live in the address (`/?category=farming,devotional&sort=views`), so a view can be shared and Back works. The server-built first view is all stories, newest first, with the same controls.

### Post ending
After the writer's design, under one hairline rule, in this order: **Like** (a pill button like "Comments": a line heart, "Like" and the total; when liked, the heart fills and the pill turns leaf with a 10% leaf ground; `aria-pressed`, and the total is announced when it changes), then, on the same row, **WhatsApp** (opens WhatsApp with the title and the link, tagged `utm_source=whatsapp` so the visit totals can count it), **Share** (the phone's own share sheet, only where the browser has one) and **Copy link** (reads "Copied" for 2.5s), all pills like Like, wrapping onto the next line on small phones; then **Comments** (the "Comments" button, which loads them only when tapped; `#comments` links open them), then **Written by**, then **Next lesson** when there is one, then **More from {writer}**: up to 4 of the writer's other stories as story cards, all Standard size, 1 column on phones and 2 from 640px, without the writer line (the heading already names them), in the same category colours as the home page. There is no promo card after a post.

### Floating action bar (`PostActionBar`)
On post pages only: a white pill with a line ring and the card shadow (`0 8px 24px -12px`, ink at 25%), floating at the bottom centre, 16px above the bottom edge (or the iPhone home bar). Bottom centre and not a side rail, because posts use the full width and phones have no room at the side. Five 44px icon buttons in ink, leaf on hover: **Like** with the count (the same state as the Like button at the end; the heart fills leaf when liked), **Comments** (jumps to them and opens them), **WhatsApp**, **Share** (the share sheet; **Copy link** where the browser has none), a hairline divider, then **Back to top** (moves keyboard focus to the top as well). Each has a spoken name and a tooltip. Hidden for the first screen of the post and again once the full row at the end is in view, so the buttons never show twice; it slides up 16px and fades in over 200ms (instant with reduced motion), and can't be focused while hidden.

### Story page (`/story`)
The platform's story in the same quiet frame: a display headline, the route line, Veera's intro and avatar link, then ruled lists ("Two tracks, one notebook", "Built from scratch") instead of card grids, "What's next", and a signature. True facts only.

### We Farm At (`/we-farm-at`, `/we-farm-at/new`)
One compact poster instead of a page header: a paper band (rounded-2xl, line border, no shadow) with the soil heading (24px, 30px from tablet) and one line of ink at 80% on the left, and the actions on the right (on phones under the text, full width). Signed out: the white "Continue with Google" button and "Your email is never shown". Signed in: the solid ledger-navy "Start a crop journal" button (40px, 44px on touch, the header button's hover and press states), and under it a 28px photo, the full name and a small "Sign out" button. While sign-in is being checked, grey bars of the same size stand in, so nothing jumps. Then the soil rule and "Crop journals", every farmer's journal, newest first, readable by everyone and editable only by its owner: rows separated by line hairlines, the crop (and variety in ink at 70%) in soil as the row's one link, stretched over the row, a stage pill on the right ("Growing" in leaf until the expected end of the crop, "Completed" in soil after it, "Ended" in ledger navy once the farmer has settled the last round; always a word with a ring, never colour alone), then acres and place in ink at 80%, the dates in muted tabular figures, and the farmer's 24px photo and name. A journal page (`/we-farm-at/{id}`) has the back link, the crop as the page heading with its status pill, the variety, the farmer, a list of facts (Area, Started on, Expected end of crop, Place) as hairline rows with the value in semibold on the right, then About this crop (the notes from the crop form). Its owner also sees a note in a paper box. Under a soil rule comes the **Ledger**: three paper tiles (Spent, Money in, and Profit in leaf or Loss in danger, a word as well as a colour) with the per-acre figures in muted text under them, then "Entries", a table oldest first with Date, Item (the item in semibold, its category in muted xs) and Amount (tabular, "−" for money spent in ink, "+" for money in leaf, right-aligned). Rows sit on line hairlines; a chevron button opens a row on paper at 60% to show the date, type and category, then the farmer's experience. On phones the date shortens to "25 Jun" and the category drops under the item, so the table keeps its three columns. The owner gets a ledger-navy "+ Add entry" beside "Entries" and an "Edit entry" button in each opened row. **The add and edit form replaces the table** (the totals stay above it), with "← Back to ledger" above its heading; its address is `?entry=new` or `?entry={id}`, so the phone's Back button returns to the table. The form is one paper-edged group: a two-option Type (Money spent / Money in, the chosen one ringed in ledger), Date, For/From (categories that match the type), Item, Amount with a ₹ prefix (whole rupees, commas allowed), and Your experience with a counter. Cancel and Back ask before discarding changes; Delete entry (danger text) asks inline before deleting. After saving, the table comes back scrolled to that entry, opened. **Rounds.** A journal is the whole crop; each settlement closes one round with the entries the farmer picks for it, until the farmer ends the crop. The totals tiles are the whole crop. Every row starts with a **round dot**: the round number in bold on its round colour (six colours, `--wb-round-1` to `-6`, each with a Day and Night value and a number colour checked for contrast; they repeat after six, the number never does), or a dashed empty circle for an entry still in the open round. The dot's hover text, and the opened row, say "Round 1 · settled 23 Dec 2026 · Loss − ₹10,150". Above the table, once a round exists, **round chips** (pill buttons with a dot: "All · 13", "Round 1 · − ₹10,150", "Open · ₹9,000") filter the table; the pressed chip is ringed in ledger. Under the entries comes **Rounds**: for the owner first a dashed box for the open round ("Open round 2 · 3 entries · Profit ₹9,000", with "Settle round 2" in ledger navy and "End the crop" outlined), or once ended, "The crop ended with round 2" and "Reopen the crop"; then one paper box per round, newest first: its dot and "Round N" (and "Ended the crop" for the last), "Settled on … · 10 entries · Sold 145 kg (about ₹119 a kg)", its profit large in leaf or "Loss" in danger, spent, money in and per acre, its note, and for the owner "Edit round N". The settle form takes the open round's place: **Entries in this round** is a dropdown whose button reads "10 of 13 selected · Spent ₹36,450 · In ₹26,300" and opens a checkbox list (date, item, amount, with Select all and Clear; all open entries ticked at first), then the round's profit live, Settled on, Quantity sold with a unit, How the round went, and "This is the last round: end the crop" (latest round only). Only the latest round can be undone (danger text, asked inline); its entries go back to the open round. Once the crop has ended, Add entry and Settle are hidden; entries and rounds can still be corrected. **Field notes** sits between the facts and the Ledger, under its own soil rule: the crop's timeline, what the farmer saw or did on a day, with or without money. Newest first, as an ordered list on a hairline line in `line` colour that joins each note's round dot (placed by date: "During round 1", or the dashed circle for the open round; notes aren't tagged to rounds). A closed note is a full-width button: chevron, the date in muted (with a camera icon and "2 photos" when it has any), the note's first line in semibold ink, truncated ("1 photo" for a note with only photos); opened, it takes a paper/60 tint and shows "During round N", the rest of the note, its photos as square thumbnails (rounded-lg, line border, two a row on a phone, four from tablet; each opens the full size) and, for the owner, "Edit note". "Open all" / "Close all" in leaf text above the list when there is more than one note; the owner gets "+ Add note" in ledger navy on the right. Readers don't see the section until there is a note; the owner sees a dashed empty box inviting the first. The note form takes the timeline's place, like the entry form (in the address as ?note=new or ?note=<id>, "← Back to notes"): Date, then Note (4,000 characters, with a count), whose first line becomes the timeline title, then Photos ("Optional · 1 / 4"): square tiles with a round take-out button, and a dashed "Add photos" tile with a camera icon while there is room. A picked photo is shrunk in the browser (1600px and 400px WebP, under 700 KB) and saved at once as bytes in Firestore, its tile showing "Saving…"; one that doesn't end up in a saved note is deleted again. A note needs text or a photo; "Save note" in ledger navy, "Delete note" in danger text, asked inline. Notes can still be added after the crop has ended. At the bottom of the journal, under a soil rule, come **Comments**: the post comments as they are (the "Comments" pill that loads them on a tap, the Google sign-in box, the editor, newest first), stored on the journal. The farmer can delete any comment on their journal, as a writer can on their post; the notices say "this journal". Crop journals are their own kind of document, never blog posts in the Farming category. `/we-farm-at/new` uses the same poster, then the crop form (kept out of search results): four groups (The crop, Dates, Where, Notes), each a fieldset with a soil legend on a faint surface, line border, rounded-2xl, two columns from tablet. Inputs are 44px, 16px text (no zoom on phones), a line border that turns leaf on focus and danger when wrong, with the message in danger under the field; saving with mistakes moves focus to the first one. "Use my location" is a quiet outline button; the exact location is optional and private, said next to it. The form is kept in the browser while typing. Cancel (leaf link) on the left and the solid ledger-navy "Save journal" on the right, under a hairline. The poster is the one card outside story lists and the home dropdown.

### Writer card (`WriterCard`)
The handshake after a post. A hairline rule above, a 48px avatar, "Written by", the name in soil, and "All stories →" in leaf.

### Next lesson (`NextLesson`)
The way to the next part of a series. Soil-tinted rules above and below, the "Next lesson" label, then the title in leaf with an arrow. Hidden on the writer's newest post.

### Writer header
A 64px avatar beside the writer's name in display type, with "@handle · N stories" in muted, and a soil-tinted rule below.

### Site footer
A full-width hairline rule, then the Pacifico wordmark with "From Code to Crops", and "All stories", "Story" and "Privacy" links. Links only to pages that exist.

### Focus and selection
Keyboard focus is a 2px leaf outline with a 2px offset on every focusable element; on home cards it is drawn around the whole card. Selected text is tinted leaf at 22% with ink text.

## Do's and Don'ts

### Do:
- **Do** use leaf (#2e693e) only for things a reader can tap.
- **Do** separate rows with line (#e6dccb) hairlines and page headers with soil at 20%.
- **Do** give Telugu titles line height 1.5.
- **Do** keep tap targets at least 24px tall.
- **Do** keep the frame free of promotion: nothing between stories, inside a post, or inside a story grid.
- **Do** write a category's name next to its colour, and give a new category the next colour in the fixed order.
- **Do** keep the frame out of code posts: their markup and CSS render untouched in their shadow root.

### Don't:
- **Don't** add shadows, gradients, glass or cards to the frame. Story cards in story lists (the home grid, "More from" and the writer page) and the home dropdown are the only cards and shadows; don't spread them to other parts of reading pages.
- **Don't** add a fifth category hue, or a coloured bar down one side of a card.
- **Don't** load any web font other than the Pacifico logo.
- **Don't** put an eyebrow label above a heading.
- **Do** check both Day and Night on desktop and mobile, including the Studio preview.
- **Don't** link to pages that don't exist yet from the header or footer.
