import { z } from "zod";

export const SchemaVersionSchema = z.literal("1.0.0");

/** kebab-case id: a-z, 0-9 and single dashes. */
export const KebabSlugSchema = z
  .string()
  .min(2)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be kebab-case (a-z, 0-9, -)");

export const NonEmptyTextSchema = z.string().regex(/\S/, "must not be blank");

/** Real calendar instant in the project's +07:00 offset (docs/standards timestamp rule). */
export const Timestamp07Schema = z.iso
  .datetime({ offset: true })
  .regex(/\+07:00$/, "must use the +07:00 offset");

export const Sha256HexSchema = z.string().regex(/^[0-9a-f]{64}$/, "must be 64 lowercase hex chars");

/** Repo-relative POSIX path: no leading slash, no URI scheme, no backslashes. */
export const RelativePathSchema = z
  .string()
  .regex(/^(?!\/)(?![A-Za-z][A-Za-z0-9+.-]*:)[^\\]+$/, "must be a relative POSIX path");

/** E1 real board, E2 real software/cloud, E3 simulated, E4 untested. */
export const EvidenceTierSchema = z.enum(["E1", "E2", "E3", "E4"]);
export type EvidenceTier = z.infer<typeof EvidenceTierSchema>;

export const StageNumberSchema = z.int().min(0).max(10);

/** Adds a "duplicate id" issue for every repeated `id` in an array of objects. */
export function uniqueIds<T extends { id: string }>(
  items: T[],
  ctx: z.RefinementCtx,
  path: string,
) {
  const seen = new Set<string>();
  items.forEach((item, index) => {
    if (seen.has(item.id)) {
      ctx.addIssue({
        code: "custom",
        message: `duplicate id "${item.id}"`,
        path: [path, index, "id"],
      });
    }
    seen.add(item.id);
  });
}
