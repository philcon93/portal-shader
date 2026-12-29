import babelParser from "@babel/eslint-parser";
import { defineConfig, globalIgnores } from "eslint/config";
import validateJsxNesting from "eslint-plugin-validate-jsx-nesting";
import globals from "globals";
import { guardrailRules } from "./eslint.guardrails.mjs";

export default defineConfig([
  {
    files: ["**/*.{ts,tsx,js,mjs}"],
    languageOptions: {
      parser: babelParser,
      parserOptions: {
        requireConfigFile: false,
        babelOptions: {
          presets: ["@babel/preset-typescript", "@babel/preset-react"],
        },
      },
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: {
      "validate-jsx-nesting": validateJsxNesting,
    },
    rules: {
      ...guardrailRules,
      "validate-jsx-nesting/no-invalid-jsx-nesting": "error",
    },
  },
  {
    files: ["scripts/**/*.{js,mjs}"],
    rules: {
      "no-console": "off",
    },
  },
  globalIgnores(["dist/**", "node_modules/**", "screenshots/**"]),
]);
