import { finalCss, parseSource, type ParsedSource } from "./customHtml";
import { buildCss } from "./tailwindEngine";

export type BuiltPost = ParsedSource & { css: string };

/**
 * The writer's document → the clean body and the Tailwind CSS for this post only, for the preview
 * (and, from S4, for saving). The script is scanned too, for classes like classList.add("hidden").
 */
export async function buildCustomPost(source: string): Promise<BuiltPost> {
  const parsed = parseSource(source);
  const css = finalCss(await buildCss(parsed.styles, parsed.html, parsed.script));
  return { ...parsed, css };
}
