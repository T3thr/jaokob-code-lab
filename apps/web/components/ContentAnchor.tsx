import type { AnchorHTMLAttributes } from "react";
import { resolveContentLink } from "@/lib/lesson-links";
import { source } from "@/lib/source";
import { PeekLink } from "./PeekPreview";

const docsUrl = (path: string) => source.getPages().find((page) => page.path === path)?.url;

/**
 * The MDX <a> of a lesson or history file: app routes for content links, plain text for private ones.
 * Links resolve against the file's own path, so each statically rendered page binds one.
 */
export function contentAnchor(fromPath: string) {
  // biome-ignore lint/correctness/noComponentHookFactories: bound once per server render of a static page, no state to lose
  return function ContentAnchor({ href = "", children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) {
    const target = resolveContentLink(fromPath, href, docsUrl);
    if (target === null) return <span>{children}</span>;
    // A file download, not a page: next/link would try to prefetch it as a route.
    if (target.startsWith("/api/circuits/"))
      return (
        <a href={target} download {...rest}>
          {children}
        </a>
      );
    if (/^https?:/.test(target))
      return (
        <a href={target} rel="noreferrer" {...rest}>
          {children}
        </a>
      );
    // Peeks where the page has previews of the target, and is a plain next/link everywhere else.
    return (
      <PeekLink href={target} {...rest}>
        {children}
      </PeekLink>
    );
  };
}
