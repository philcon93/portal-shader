import babelParser from "@babel/eslint-parser";
import { node, react, withParser } from "@philcon93/eslint-config";
import { defineConfig, globalIgnores } from "eslint/config";

const babelParserOptions = {
  requireConfigFile: false,
  babelOptions: {
    presets: ["@babel/preset-typescript", "@babel/preset-react"],
  },
};

export default defineConfig([
  ...withParser(react, babelParser, babelParserOptions),
  ...withParser(
    node.map((config) => ({
      ...config,
      files: ["scripts/**/*.{js,mjs}", "*.config.mjs"],
    })),
    babelParser,
    babelParserOptions,
  ),
  globalIgnores(["dist/**", "node_modules/**", "screenshots/**", "screenshots-out/**"]),
]);
