"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { HIT_PATH, indiaDay, NO_COUNT_KEY, type Hit } from "@/lib/traffic";

/** Seconds on a post, with the page in front, before reaching its end counts as a read */
const READ_SECONDS = 30;

// Kept on the visitor's device. None of these is an id: they only stop counting someone twice.
const SEEN_DAY = "weatblog-seen-day"; // the last India day this device was counted
const SEEN_EVER = "weatblog-seen"; // "1" once this device has been counted
const POSTS_TODAY = "weatblog-posts-today"; // { day, ids } posts opened today
const READS_TODAY = "weatblog-reads-today"; // { day, ids } posts read today
const VISIT = "weatblog-visit"; // sessionStorage: this visit's source, so its reads count there too

type Visit = Pick<Hit, "referrer" | "utmSource" | "utmCampaign">;

/**
 * Counts page opens and reads on reader pages (docs/traffic-design.md). Sends a tiny beacon to
 * /api/hit; no Firebase, no cookies. Post pages mark their end with data-traffic-post.
 */
export function TrafficBeacon() {
  const pathname = usePathname();

  useEffect(() => {
    if (get(localStorage, NO_COUNT_KEY) === "1") return;
    const stops: (() => void)[] = [];

    // After the page has painted, so counting never competes with it
    const timer = window.setTimeout(() => {
      // Next keeps pages you left hidden in the document: only the visible post counts
      const marker = [...document.querySelectorAll<HTMLElement>("[data-traffic-post]")].find(
        (el) => el.getClientRects().length > 0,
      );
      const postId = marker?.dataset.trafficPost || undefined;
      const day = indiaDay();

      const firstToday = get(localStorage, SEEN_DAY) !== day;
      const firstEver = get(localStorage, SEEN_EVER) !== "1";
      set(localStorage, SEEN_DAY, day);
      set(localStorage, SEEN_EVER, "1");

      let visit = readJson<Visit>(sessionStorage, VISIT);
      const landing = !visit;
      if (!visit) {
        visit = landingVisit();
        set(sessionStorage, VISIT, JSON.stringify(visit));
      }

      const firstPostToday = postId ? addToday(POSTS_TODAY, day, postId) : false;
      send({
        kind: "view",
        postId,
        firstToday,
        firstEver: firstToday && firstEver,
        firstPostToday,
        landing,
        ...(landing ? visit : {}),
      });

      if (postId && marker && !readToday(day, postId)) stops.push(watchRead(marker, postId, visit));
    }, 800);

    return () => {
      window.clearTimeout(timer);
      for (const stop of stops) stop();
    };
  }, [pathname]);

  return null;
}

/** Waits for the end of the post and READ_SECONDS in front, then sends one read */
function watchRead(marker: HTMLElement, postId: string, visit: Visit) {
  let seconds = 0;
  let reachedEnd = false;
  let done = false;

  const finish = () => {
    if (done || !reachedEnd || seconds < READ_SECONDS) return;
    done = true;
    stop();
    if (addToday(READS_TODAY, indiaDay(), postId)) send({ kind: "read", postId, ...visit });
  };

  const tick = window.setInterval(() => {
    if (document.visibilityState === "visible") seconds++;
    finish();
  }, 1000);
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      reachedEnd = true;
      finish();
    }
  });
  observer.observe(marker);

  function stop() {
    window.clearInterval(tick);
    observer.disconnect();
  }
  return stop;
}

/** Where this visit came from: the referrer's host and any utm tags in the address */
function landingVisit(): Visit {
  const params = new URLSearchParams(window.location.search);
  let referrer: string | undefined;
  try {
    referrer = document.referrer ? new URL(document.referrer).hostname : undefined;
  } catch {
    referrer = undefined;
  }
  return {
    referrer,
    utmSource: params.get("utm_source") ?? undefined,
    utmCampaign: params.get("utm_campaign") ?? undefined,
  };
}

function send(hit: Hit) {
  const body = JSON.stringify(hit);
  try {
    if (navigator.sendBeacon?.(HIT_PATH, new Blob([body], { type: "application/json" }))) return;
  } catch {
    // fall through to fetch
  }
  void fetch(HIT_PATH, { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(
    () => {},
  );
}

/** Adds id to today's list; true if it wasn't there yet. A new day starts an empty list. */
function addToday(key: string, day: string, id: string) {
  const list = readJson<{ day: string; ids: string[] }>(localStorage, key);
  const ids = list?.day === day && Array.isArray(list.ids) ? list.ids : [];
  if (ids.includes(id)) return false;
  set(localStorage, key, JSON.stringify({ day, ids: [...ids, id].slice(-200) }));
  return true;
}

function readToday(day: string, id: string) {
  const list = readJson<{ day: string; ids: string[] }>(localStorage, READS_TODAY);
  return list?.day === day && Array.isArray(list.ids) && list.ids.includes(id);
}

// Storage can be missing or full (private modes): counting then simply does less
function get(storage: Storage, key: string) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function set(storage: Storage, key: string, value: string) {
  try {
    storage.setItem(key, value);
  } catch {
    // not counted as well, and that's fine
  }
}

function readJson<T>(storage: Storage, key: string): T | null {
  try {
    const value = get(storage, key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}
