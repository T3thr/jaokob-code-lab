import type { PreviewRegistry } from "./preview-registry";

/** The registry key of an href, whose Thai heading id Markdown may percent-encode; undefined when unknown. */
export function previewKey(registry: PreviewRegistry, href: string): string | undefined {
  if (Object.hasOwn(registry, href)) return href;
  try {
    const decoded = decodeURI(href);
    return Object.hasOwn(registry, decoded) ? decoded : undefined;
  } catch {
    return undefined;
  }
}
