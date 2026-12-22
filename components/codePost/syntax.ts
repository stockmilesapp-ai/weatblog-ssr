import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import yaml from "highlight.js/lib/languages/yaml";
import xml from "highlight.js/lib/languages/xml";

hljs.registerLanguage("bash", bash);
hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("json", json);
hljs.registerLanguage("yaml", yaml);
hljs.registerLanguage("xml", xml);

export function colourCode(code: HTMLElement) {
  if (code.children.length || code.dataset.highlighted) return;
  const text = code.textContent ?? "";
  const specified = code.className.match(/\blanguage-([\w-]+)/)?.[1];
  const language = specified || (text.startsWith("---") ? "yaml" : code.closest("[data-cmd]") ? "bash" : null);
  if (!language || !hljs.getLanguage(language)) return;
  // Input is always literal text. Highlight.js escapes it before adding token spans.
  code.innerHTML = hljs.highlight(text, { language, ignoreIllegals: true }).value;
  code.dataset.highlighted = "true";
}
