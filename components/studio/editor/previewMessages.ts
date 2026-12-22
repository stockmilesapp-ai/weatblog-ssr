// What the editor and its preview iframe say to each other (window.postMessage, same origin only).

export type PreviewContent = {
  /** Declarative shadow DOM markup, as the reader page gets it */
  markup: string;
  snapshot?: boolean;
  propertyCss: string;
  script: string;
};

export type ToPreview = { type: "weat-preview:content"; content: PreviewContent };
export type FromPreview = { type: "weat-preview:ready" };

export const isFromPreview = (data: unknown): data is FromPreview =>
  !!data && typeof data === "object" && (data as { type?: unknown }).type === "weat-preview:ready";

export const isToPreview = (data: unknown): data is ToPreview =>
  !!data && typeof data === "object" && (data as { type?: unknown }).type === "weat-preview:content";
