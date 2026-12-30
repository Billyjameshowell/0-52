import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    env: { NEXT_PUBLIC_ANY_WEEK_PICK: "0", NEXT_PUBLIC_SANDBOX: "0", DEV_LOGIN: "0" },
  },
});
