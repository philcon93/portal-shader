#!/usr/bin/env node
/**
 * Re-run a pnpm script until it fails or the repeat count is reached.
 * Usage: node scripts/repeat.mjs [count] [pnpm-script] [-- extra args]
 * Default: 5 runs of `test`.
 */
import { spawnSync } from "node:child_process";

const argv = process.argv.slice(2);
let count = 5;
let script = "test";
const extra = [];

if (argv[0] && /^\d+$/.test(argv[0])) count = Number(argv.shift());
if (argv[0] && argv[0] !== "--") script = argv.shift();
if (argv[0] === "--") argv.shift();
extra.push(...argv);

if (!Number.isInteger(count) || count < 1) {
  process.stderr.write("Repeat count must be a positive integer.\n");
  process.exit(1);
}

for (let i = 1; i <= count; i += 1) {
  process.stdout.write(`\n== repeat ${i}/${count}: pnpm ${script} ${extra.join(" ")} ==\n`);
  const result = spawnSync("pnpm", [script, ...extra], { stdio: "inherit", shell: false });
  if (result.status !== 0) {
    process.stderr.write(`Failed on repeat ${i}/${count}.\n`);
    process.exit(result.status ?? 1);
  }
}

process.stdout.write(`\nAll ${count} repeats of pnpm ${script} passed.\n`);
