import { posix } from "node:path";

const withHash = (path: string, hash: string | undefined) => (hash ? `${path}#${hash}` : path);

/**
 * Where a relative link inside a lesson or history MDX file (path relative to content/languages)
 * points in this app, or null to keep it as plain text (a private doc, a file with no page).
 */
export function resolveContentLink(
  fromPath: string,
  href: string,
  docsUrl: (docsPath: string) => string | undefined,
): string | null {
  if (/^(?:https?:|mailto:|#)/.test(href)) return href;
  const [path = "", hash] = href.split("#");
  const target = posix.normalize(posix.join(posix.dirname(fromPath), path));
  const lesson = /^([a-z0-9-]+)\/tracks\/([a-z0-9-]+)\/modules\/([a-z0-9-]+)\/lesson\.mdx$/.exec(target);
  if (lesson) return withHash(`/learn/${lesson[1]}/${lesson[2]}/${lesson[3]}`, hash);
  const story = /^([a-z0-9-]+)\/history\/([a-z0-9-]+)\.mdx$/.exec(target);
  if (story) return withHash(`/learn/${story[1]}/history/${story[2]}`, hash);
  // An authored circuit downloads as that exact file, not the bench's generic full export.
  const circuit = /^([a-z0-9-]+)\/tracks\/([a-z0-9-]+)\/circuits\/([a-z0-9-]+\.diagram\.json)$/.exec(target);
  if (circuit) return `/api/circuits/${circuit[1]}/${circuit[2]}/${circuit[3]}`;
  // Cards are a flat deck on one page, so a card file maps to its anchor there and any hash of its own is moot.
  const card = /^[a-z0-9-]+\/cards\/(CARD-[A-Z0-9-]+)\.yaml$/.exec(target);
  if (card) return `/cards#${card[1]}`;
  if (target.startsWith("../../docs/")) {
    const url = docsUrl(target.slice("../../docs/".length));
    return url ? withHash(url, hash) : null;
  }
  return null;
}
