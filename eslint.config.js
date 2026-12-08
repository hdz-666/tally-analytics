import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  // Build output and the PWA's generated service worker.
  globalIgnores(["dist", "dev-dist", "coverage"]),

  // The app: React + TypeScript in the browser.
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      // Existing code has these; warn so lint passes and they get fixed
      // over time. Raise them to "error" once the warnings are gone.
      "@typescript-eslint/no-explicit-any": "warn",
      "react-hooks/set-state-in-effect": "warn",
      // Only affects hot reload in dev: a file that also exports helpers
      // reloads the whole page instead of just the component.
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
      // `_name` marks a value that is unused on purpose.
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },

  // Tests: Vitest globals, and mocks may export anything.
  {
    files: ["src/**/*.test.{ts,tsx}", "src/__tests__/**", "src/test/**"],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      "react-refresh/only-export-components": "off",
      // Mocks stand in for loosely typed libraries (charts, antd internals).
      "@typescript-eslint/no-explicit-any": "off",
    },
  },

  // Build config and Node scripts.
  {
    files: ["*.{js,ts}", "scripts/**/*.{js,mjs}"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
  },
]);
