import js from "@eslint/js";
import globals from "globals";
import { defineConfig } from "eslint/config";

// Minimal working config for this toolchain (eslint 10 + @eslint/js + globals).
// typescript-eslint / @eslint-react are omitted: they hard-reject TypeScript 7.0,
// which is the version pinned in package.json and must not be upgraded (STEP 2).
// As a result, .ts/.tsx files cannot be parsed by eslint in this environment;
// that parse failure is reported honestly by the audit rather than crashing it.
export default defineConfig([
  {
    ignores: [
      "node_modules/**",
      ".audit/**",
      ".vitest/**",
      "client/dist/**",
      "server/dist/**",
      "scripts/**",
    ],
  },
  {
    files: ["**/*.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
    plugins: { js },
    extends: ["js/recommended"],
    languageOptions: { globals: globals.browser },
  },
]);
