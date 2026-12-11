import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [{ find: /^@\//, replacement: fileURLToPath(new URL("./", import.meta.url)) }],
  },
  // CP_BUNDLE=1 (the build script, after next build) runs only the suite that reads .next/.
  test: process.env.CP_BUNDLE
    ? { include: ["test/bundle/**/*.test.ts"] }
    : { include: ["**/*.test.{ts,tsx}"], exclude: ["node_modules/**", ".next/**", "test/bundle/**"] },
});
