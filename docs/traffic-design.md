# Traffic: tech design and implementation plan

Status: **draft for approval**. Nothing here is built yet.

## 1. Goal

See how the blog grows, day by day, in the studio:

- how many people opened it, how many read, how many came back
- where they are (country, Indian state, city)
- where they came from (Instagram, YouTube, Google, WhatsApp, …) and which promotion brought them
- which posts they read, on which devices

**Privacy first.** No cookies, no IP addresses, no ID for any visitor, no visitor history. Only daily
totals are saved, such as "Instagram: 23 visitors on 20 Dec". A visitor can't be followed from day to
day, so these are counts, not tracking of people.

## 2. What is counted

All days are India days (Asia/Kolkata), like every other date on the site.

| Count | Rule |
|---|---|
| **Views** | every page open |
| **Visitors** | a device's first page open of the day. Someone who comes on 3 days counts once on each day |
| **New visitors** | a visitor whose device has never been here before |
| **Returning visitors** | Visitors − New visitors |
| **Reads** | on a post: about 30 s on the page and the end of the post reached. At most once per post per device per day |
| **Comments** | already counted on the Dashboard |

**Details**, each counted for visitors (and for reads where it says so):

| Detail | From | Kept as |
|---|---|---|
| Country | Vercel header `x-vercel-ip-country` | `IN`, `US`, … |
| Region | `x-vercel-ip-country-region` | `IN-AP`, `IN-TG`, `US-NY`, … |
| City | `x-vercel-ip-city` (percent-decoded) | `Hyderabad`, … (at most 40 letters) |
| Source | the landing page's referrer, or `utm_source` | `instagram`, `youtube`, `google`, `facebook`, `x`, `linkedin`, `whatsapp`, `other`, `direct` |
| Campaign | `utm_campaign` | lowercase `a-z 0-9 - _`, at most 40 letters |
| Device | Next's `userAgent()` | `mobile`, `tablet`, `desktop` |
| Browser | Next's `userAgent()` | `Chrome`, `Safari`, `Mobile Safari`, `Samsung Internet`, … |
| Post | the page address | the post id |

- **Source and campaign** are counted only on the **landing page** (the first page of a visit), so moving
  around the site doesn't count as new arrivals.
- **Reads** are also counted by source and campaign, so you can compare quality: "Instagram brought 40,
  12 read" vs "YouTube brought 15, 9 read".
- **WhatsApp and most apps send no referrer**, so they show as `direct` unless the link is tagged. The
  studio will make tagged links (T3).

**Not counted:**
- bots, as far as `userAgent().isBot` can tell (most bots also run no JavaScript)
- visits from a browser where you have used the studio (it marks that browser as yours)
- studio pages
- page loads where the visitor's browser blocks the signal

## 3. How it works

```
Reader's page ──(1) sendBeacon /api/hit──▶ Next route handler on Vercel
   tiny script                                 │  (2) checks, adds country + device
   (no Firebase)                               ▼
                                     Firebase Admin (server only)
                                               │  (3) +1 increments, one batch
                                               ▼
                                     Firestore: traffic/days/{day}, traffic/total
                                               ▲
Studio (platform admin) ──(4) reads 7–90 day documents
```

1. **On the reader's page**, a small client component (`components/traffic/TrafficBeacon.tsx`, about 1 KB):
   - On page open it sends `{ kind: "view", path, postId?, firstToday, firstEver, landing, referrer?, utm? }` to `/api/hit` with `navigator.sendBeacon`. That never slows the page, and it still works as the page closes.
   - It works out `firstToday` and `firstEver` from two values on the visitor's device: `weatblog-seen-day` (the last day counted) and `weatblog-seen` (yes/no). `landing` comes from a sessionStorage mark. None of these is an ID.
   - On a post, it watches the post's end (`PostEnd`) with IntersectionObserver and times visible seconds with `visibilitychange`. When both are done it sends `{ kind: "read", postId, … }` once per post per day (`weatblog-read-<postId>` = day).
   - It loads after the page is idle, and it isn't in the studio.
2. **`app/api/hit/route.ts`** (`POST` only):
   - It answers `204` at once and does the work in `after()`, so the visitor never waits.
   - It refuses bodies over 2 KB, unknown kinds, other sites' `Origin`, and bots.
   - It checks the post id format, then cleans every value (sections 2 and 5).
   - It never stores the IP or the full user-agent.
3. **Server writes** go through `firebase-admin` with a service account (section 6). Each hit is one batch of `FieldValue.increment(1)` on two documents: the day and the all-time total.
4. **The studio reads** the day documents with one query by id range (7, 30 or 90 days), plus the total document.

## 4. Data model

```
traffic/total                       ← all time
traffic/days/d/{yyyy-mm-dd}         ← one per India day
```

Each document has the same fields:

```
views, visitors, newVisitors, reads              numbers
countries   { IN: 12, US: 3 }                    visitors
regions     { "IN-AP": 8, "IN-TG": 2 }           visitors
cities      { Hyderabad: 5 }                     visitors
sources     { instagram: 9, direct: 4 }          visitors (landing only)
sourceReads { instagram: 3 }                     reads
campaigns   { "reel-dec20": 7 }                  visitors (landing only)
campaignReads { "reel-dec20": 2 }                reads
devices     { mobile: 10, desktop: 5 }           visitors
browsers    { Chrome: 9, "Mobile Safari": 4 }    visitors
postViews   { <postId>: 20 }
postVisitors{ <postId>: 14 }
postReads   { <postId>: 6 }
updatedAt
```

- **Two writes per hit.** On the free plan's 20,000 writes a day, that's about 7,000 page opens a day before costs start.
- **Studio cost:** a 30-day view is 31 document reads per load.
- **Keys** are cleaned to letters, numbers, `-` and `_`, and are written with `FieldPath`, so no value can reach another field.
  - Unknown sources become `other`.
  - Cities and campaigns are cut to 40 letters.
  - A day document stays far below Firestore's 1 MiB limit.
- **Limit:** Firestore handles about **1 sustained write per second per document**. That's far beyond the blog's traffic today. If a post ever goes viral for hours, we'd split the day document into shards then. Short bursts are fine.

## 5. Abuse and trust

- **Browsers can't write counts at all.** The rules deny every client write to `traffic/**`. Only the server, with its own key, writes.
- **Fake hits still look like real visits.** Someone could script `/api/hit`, and no counter can fully stop that without tracking people. The server checks bots, `Origin` and body size, and each hit adds at most +1 to each count.
- **Counts are near, not exact.** Blockers, private modes and cleared storage all shift them a little. They're fine for daily trends and for comparing promotions.

## 6. Security and setup (things you do)

1. **A service account with narrow rights.** In Google Cloud, IAM → Service accounts, create `weatblog-traffic` with the role **Cloud Datastore User** (Firestore read and write, nothing else). Then create a JSON key.
   - Don't use the Firebase "Admin SDK" key: it has full rights over the whole project.
2. **Vercel:** Project → Settings → Environment Variables, add `FIREBASE_TRAFFIC_KEY` with the whole JSON, for **Production** only. I never see it. It isn't in the code or in git (`.env*` is already ignored).
3. **Rules:** publish the new `traffic` rules (`firebase deploy --only firestore:rules --project weatblog`).
4. **Your role:** the traffic numbers are for the site owner, so the rules allow reading them only to a `platform_admin`. Check that your own `users/{uid}` document has `role: "platform_admin"`. If it doesn't, tell me and we'll decide.

**Without the key** (for example in preview deploys), `/api/hit` does nothing and still answers `204`, so pages are never affected.

## 7. Studio screens

**Dashboard card "Visitors"** (T2), for the platform admin only:
- today and the last 7 days, each with views and reads
- all time
- a link to **Traffic**

**Traffic page** (`/studio/traffic`, a new side menu item for the admin, T2):
- range: 7 / 30 / 90 days
- a chart by day of visitors, views and reads, as plain SVG (no chart library)
- new vs returning, and the share of visitors who read
- top lists: countries (with regions and cities underneath), sources (visitors, reads, read share), devices, browsers
- top posts (views, visitors, reads)

**Promotions** (T3):
- **Tracked link builder:** choose a post or the home page, a source (Instagram, YouTube, WhatsApp, Facebook, other) and a campaign name. You get a link like `…/@veera/soil-testing?utm_source=instagram&utm_campaign=reel-dec20`, with a **Copy** button. Nothing is saved: the link itself carries the tags.
- **Campaigns list:** visitors, reads and read share per campaign, for the chosen range.
- **Per-post columns** on the Dashboard table: Views and Reads (30 days).

## 8. Privacy page

A new section, "Counting visits":
- what's counted: the daily totals listed above
- what's never kept: IP, cookies, identity, visit history
- the two yes/no marks kept on the device, and how to clear them (clear site data)
- that country, region and city come from the internet address only for the moment of the visit and aren't kept

It also updates "On your device".

## 9. Modules and files

**T1 — collecting** (deploy first: counting starts from this deploy, with no history)
- New: `lib/traffic.ts` (cleaning, referrer → source, India day, field names), `app/api/hit/route.ts`, `lib/server/trafficStore.ts` (firebase-admin, emulator aware), `components/traffic/TrafficBeacon.tsx`
- Changed: `app/(site)/layout.tsx` (adds the beacon), the post page (passes `postId` and marks the end), `StudioGate.tsx` (marks the browser as the writer's), `firestore.rules` (`traffic`), `scripts/test-rules.mjs` (new cases), `app/(site)/privacy/page.tsx`
- Package (needs your OK): **`firebase-admin`**, server only, so readers download none of it

**T2 — seeing**
- New: `lib/client/studioTraffic.ts`, `components/studio/traffic/TrafficCard.tsx`, `components/studio/traffic/TrafficPage.tsx`, `components/studio/traffic/DayChart.tsx`, `app/(studio)/studio/traffic/page.tsx`
- Changed: `Dashboard.tsx` (card), `StudioGate.tsx` (menu item for the admin)

**T3 — promotions**
- New: `components/studio/traffic/LinkBuilder.tsx`, the campaigns section
- Changed: `Dashboard.tsx` (Views and Reads columns)

## 10. Testing (emulator only; never the live database)

- **Rules:** clients (signed out, reader, writer, admin) can't write `traffic`. Only an admin can read it.
- **Route**, with `curl` against the emulator dev server:
  - a view adds +1 to views and visitors, and to its country, source and device
  - `firstEver` adds to newVisitors, a read adds to reads and sourceReads
  - a bot user-agent, a wrong `Origin`, a big body or a bad post id changes nothing
  - a strange city or campaign is cleaned
- **Browser:**
  - one open = one view and one visitor; a reload is one more view but no new visitor
  - reaching the end after 30 s = one read, only once
  - a `?utm_campaign` landing counts its campaign; moving to a second page doesn't count the source again
  - the studio browser isn't counted
  - no Firebase download on reader pages; no layout change
- **Studio:** the card and Traffic page against seeded day documents; ranges; empty days; phone size.
- **Checks:** `npm run test:rules`, lint, types, build.
- **Live check after T1 deploys:** a visit from your phone shows up in the day document's totals in the Firebase console, and the country is set. That also shows whether Vercel sends location on the Hobby plan, which its docs don't say.

## 11. Decisions for you

1. **Approve this design.** Then I build T1, T2 and T3 in that order, testing each, and stop before each commit for your "Commit and deploy".
2. **Install `firebase-admin`.** The other option is about 80 lines of my own code that signs the key and calls Firestore's REST API. It's smaller, but it's more code to trust. I recommend the package.
3. **City.** It's useful in India (Hyderabad vs Vijayawada), but it's the most detailed field. Keep it, or stop at state?
