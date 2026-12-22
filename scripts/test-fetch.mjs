// Integration check against a running server with the two published stories.
// JSDOM parses the response only. No browser, page scripts or subresource requests.
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const base = new URL(process.argv[2] ?? "http://localhost:3000");
const stories = [
  {
    slug: "post-soqxwh",
    passages: ["నృసింహ మంత్రరాజం", "1. ధ్యాయేత్", "కరావలంబ స్తోత్రం", "శ్రీ లక్ష్మీ నృసింహ స్వామినే నమః"],
  },
  {
    slug: "ai-agent-skills-part-1-what-they-are-20-skills-to-know-weatb-k9gp8e",
    passages: ["What is a skill?", "Skill అంటే ఏమిటి?", "Superpowers", "next-dev-loop", "Coming in Part 2"],
    skills: 20,
  },
];

async function get(path, accept, type) {
  const response = await fetch(new URL(path, base), {
    headers: accept ? { Accept: accept } : {},
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  });
  const label = `${path} (${accept ?? "default"})`;
  assert.equal(response.status, 200, label);
  assert.equal(response.headers.get("content-type")?.split(";")[0], type, label);
  return { headers: response.headers, text: await response.text() };
}

for (const { slug, passages, skills } of stories) {
  const path = `/@veera/${slug}`;
  const encoded = path.replace("@", "%40");
  const html = await get(path, null, "text/html");
  const doc = new JSDOM(html.text).window.document;
  const copy = doc.querySelector("article [data-reader-copy]");
  assert.ok(doc.querySelector("script#weat-appearance"), "Missing early theme initialization");
  assert.ok(copy, "Missing server-rendered text");
  assert.ok(copy.nextElementSibling?.matches('template[shadowrootmode="open"]'));
  assert.match(copy.nextElementSibling.content.textContent, /--wb-page/, "Missing reader theme");
  assert.equal(doc.querySelector('link[rel="alternate"][type="text/markdown"]')?.href, new URL(path + ".md", base).href);

  const md = await get(path, "text/markdown", "text/markdown");
  assert.match(md.headers.get("vary") ?? "", /(?:^|,)\s*accept\s*(?:,|$)/i);
  assert.equal(md.headers.get("x-robots-tag"), null);
  assert.equal(md.headers.get("content-location"), new URL(path + ".md", base).href);
  assert.doesNotMatch(md.text, /<script\b|<template\b|__next_f|no text version yet/i);
  for (const passage of passages) {
    assert.ok(copy.textContent.includes(passage), `HTML missing ${passage}`);
    assert.ok(md.text.includes(passage), `Markdown missing ${passage}`);
  }
  if (skills) assert.equal(md.text.match(/^### /gm)?.length, skills);
  for (const url of [path, encoded]) {
    const direct = await get(url + ".md", null, "text/markdown");
    assert.equal(direct.headers.get("x-robots-tag"), "noindex");
    assert.equal(direct.text, md.text);
  }
  assert.equal((await get(encoded, "text/html;q=0.5, text/markdown", "text/markdown")).text, md.text);
  await get(path, "text/markdown;q=0, text/html", "text/html");
  await get(path, "text/html, */*;q=0.8", "text/html");
  console.log(`PASS ${path} · ${Buffer.byteLength(md.text)} Markdown bytes`);
}
