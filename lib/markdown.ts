import "server-only";
import { JSDOM } from "jsdom";

/**
 * Clean post HTML (lib/readerCopy) → Markdown, for the markdown version of a post. It only has to
 * handle the few tags that copy keeps: headings, paragraphs, lists, tables, quotes, code, links.
 * Relative links become full ones, so the text still works when it is copied elsewhere.
 */
export function toMarkdown(html: string, base: URL): string {
  const { document } = new JSDOM(`<body>${html}</body>`).window;
  return tidy(blocks(document.body, base));
}

const BLOCKS = new Set([
  "P", "DIV", "SECTION", "ARTICLE", "ASIDE", "HEADER", "FOOTER", "FIGURE", "FIGCAPTION", "DETAILS",
  "SUMMARY", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "LI", "DL", "DT", "DD", "BLOCKQUOTE",
  "PRE", "TABLE", "HR", "CAPTION",
]);

/** The children of a block element, as Markdown paragraphs */
function blocks(parent: Element, base: URL): string {
  let out = "";
  let line = "";
  const flush = () => {
    const text = line.replace(/\s+/g, " ").trim();
    if (text) out += `${text}\n\n`;
    line = "";
  };
  for (const node of parent.childNodes) {
    if (node.nodeType === 3) {
      line += node.textContent ?? "";
      continue;
    }
    if (node.nodeType !== 1) continue;
    const el = node as Element;
    // Code with line breaks (kept by the post's CSS, not a <pre>) is a block of code
    const multiline = (el.tagName === "CODE" || el.tagName === "KBD") && (el.textContent ?? "").trim().includes("\n");
    if (multiline) {
      flush();
      out += fenced(el.textContent ?? "");
      continue;
    }
    if (!BLOCKS.has(el.tagName)) {
      line += inline(el, base);
      continue;
    }
    flush();
    out += block(el, base);
  }
  flush();
  return out;
}

function block(el: Element, base: URL): string {
  const tag = el.tagName;
  if (/^H[1-6]$/.test(tag)) {
    const text = inlineText(el, base);
    return text ? `${"#".repeat(Number(tag[1]))} ${text}\n\n` : "";
  }
  if (tag === "HR") return "---\n\n";
  if (tag === "PRE") return fenced(el.textContent ?? "");
  if (tag === "UL" || tag === "OL") return list(el, base, 0);
  if (tag === "BLOCKQUOTE") {
    const inner = tidy(blocks(el, base));
    return inner ? `${inner.split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n")}\n\n` : "";
  }
  if (tag === "TABLE") return table(el, base);
  if (tag === "SUMMARY" || tag === "DT") {
    const text = inlineText(el, base);
    return text ? `**${text}**\n\n` : "";
  }
  return blocks(el, base);
}

function fenced(text: string) {
  const code = text.replace(/^\n+|\s+$/g, "");
  const fence = code.includes("```") ? "````" : "```";
  return code ? `${fence}\n${code}\n${fence}\n\n` : "";
}

function list(el: Element, base: URL, depth: number): string {
  const ordered = el.tagName === "OL";
  let out = "";
  let n = 0;
  for (const item of el.children) {
    if (item.tagName !== "LI") continue;
    n++;
    const marker = ordered ? `${n}.` : "-";
    const pad = "   ".repeat(depth);
    const nested = [...item.children].filter((c) => c.tagName === "UL" || c.tagName === "OL");
    const copy = item.cloneNode(true) as Element;
    [...copy.children].filter((c) => c.tagName === "UL" || c.tagName === "OL").forEach((c) => c.remove());
    const text = tidy(blocks(copy, base)).replace(/\n\n/g, "\n").replace(/\n/g, `\n${pad}   `);
    out += `${pad}${marker} ${text}\n`;
    for (const sub of nested) out += list(sub, base, depth + 1);
  }
  return depth === 0 && out ? `${out}\n` : out;
}

function table(el: Element, base: URL): string {
  const rows = [...el.querySelectorAll("tr")].map((tr) =>
    [...tr.children].map((cell) => inlineText(cell, base).replace(/\|/g, "\\|") || " "),
  );
  if (!rows.length) return "";
  const width = Math.max(...rows.map((r) => r.length));
  const line = (cells: string[]) => `| ${[...cells, ...Array(width - cells.length).fill(" ")].join(" | ")} |`;
  const caption = el.querySelector("caption");
  const head = caption ? `**${inlineText(caption, base)}**\n\n` : "";
  return `${head}${line(rows[0])}\n| ${Array(width).fill("---").join(" | ")} |\n${rows.slice(1).map(line).join("\n")}\n\n`;
}

const inlineText = (el: Element, base: URL) =>
  [...el.childNodes].map((n) => (n.nodeType === 3 ? n.textContent : n.nodeType === 1 ? inline(n as Element, base) : ""))
    .join("").replace(/\s+/g, " ").trim();

function inline(el: Element, base: URL): string {
  const text = inlineText(el, base);
  switch (el.tagName) {
    case "BR":
      return "\n";
    case "STRONG":
    case "B":
      return text ? `**${text}**` : "";
    case "EM":
    case "I":
    case "CITE":
      return text ? `*${text}*` : "";
    case "S":
      return text ? `~~${text}~~` : "";
    case "CODE":
    case "KBD": {
      const code = el.textContent ?? "";
      return code ? (code.includes("`") ? `\`\` ${code} \`\`` : `\`${code}\``) : "";
    }
    case "IMG": {
      const alt = el.getAttribute("alt")?.trim();
      return alt ? `*(Picture: ${alt})*` : "";
    }
    case "A": {
      const href = el.getAttribute("href") ?? "";
      if (!text) return "";
      try {
        const url = new URL(href, base);
        if (!/^(https?|mailto):$/.test(url.protocol)) return text;
        // A link to a heading in the same post stays as text: the Markdown has no such ids
        if (href.startsWith("#")) return text;
        return `[${text}](${url.href})`;
      } catch {
        return text;
      }
    }
    default:
      return text;
  }
}

/** No more than one empty line in a row, no spaces at line ends */
const tidy = (md: string) =>
  md.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
