import { DocsLayout } from "fumadocs-ui/layouts/docs";
import type { ReactNode } from "react";
import { BRAND_CONFIG } from "@/lib/brand";
import { source } from "@/lib/source";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <DocsLayout
      tree={source.getPageTree()}
      nav={{ title: BRAND_CONFIG.name, url: "/" }}
      links={[{ text: "ออกแบบระบบ (Live)", url: "/docs/design-system" }]}
    >
      {children}
    </DocsLayout>
  );
}
