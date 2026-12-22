import { POST_THEME } from "./postTheme";

// The shadow-root shell of a Code post, shared by the reader page (lib/codePost.ts, on the server)
// and the studio preview (in the browser), so both show a post the same way.

/** @property does nothing inside a shadow root, so these rules go in the page instead */
export const PROPERTY_RULE = /@property\s+--[\w-]+\s*\{[^}]*\}/g;

// The text defaults the old app gave every code post, so our own type never leaks in.
const HOST_CSS =
  ":host{display:block;position:relative;color:#1c1917;font:400 16px/1.5 ui-sans-serif,system-ui,sans-serif;letter-spacing:normal;text-align:start}";

/** Clean body and safe CSS → declarative shadow DOM markup, plus the @property rules for the page */
export function shadowMarkup(body: string, safeCss: string) {
  return {
    markup: `<template shadowrootmode="open"><style>${HOST_CSS}${safeCss.replace(PROPERTY_RULE, "")}${POST_THEME}</style>${body}</template>`,
    propertyCss: (safeCss.match(PROPERTY_RULE) ?? []).join("\n"),
  };
}
