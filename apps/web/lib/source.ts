import { loader } from "fumadocs-core/source";
import { defineCollections, defineDocs } from "fumadocs-mdx/macro";
import { z } from "zod";

/**
 * Public docs only (DR-W4-001): every .gitignore'd folder (sprints, changelog, traceability, rfc,
 * archive, integration) stays out, so a public-only clone builds the same portal.
 */
export const docs = defineDocs({
  dir: "../../docs",
  docs: {
    files: [
      "README.md",
      "INDEX.md",
      "adr/**/*.md",
      "architecture/**/*.md",
      "curriculum/**/*.md",
      "design-system/**/*.md",
      "research/**/*.md",
      "standards/**/*.md",
    ],
    // llms.txt needs only the index; the processed-Markdown export would import fumadocs-core
    // from ../../docs, outside this app's node_modules.
    postprocess: { includeProcessedMarkdown: false },
  },
});

export const source = loader({
  baseUrl: "/docs",
  source: docs.toFumadocsSource(),
  // docs/README.md is the hub, so /docs never 404s.
  slugs: (file, next) => (file.path === "README.md" ? [] : next()),
});

/** lesson.mdx bodies and history stories; their YAML manifests load in lib/curriculum.ts. */
export const lessonBodies = defineCollections({
  type: "doc",
  dir: "../../content/languages",
  files: ["*/tracks/*/modules/*/lesson.mdx", "*/history/*.mdx", "!_template/**"],
  schema: z.object({ title: z.string(), description: z.string().optional() }),
  postprocess: { includeProcessedMarkdown: false },
});
