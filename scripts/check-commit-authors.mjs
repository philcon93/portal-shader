#!/usr/bin/env node
/**
 * Reject commits whose author email is not in commit-authors.json.
 *
 * Usage:
 *   node scripts/check-commit-authors.mjs --pre-push     # reads git pre-push stdin
 *   node scripts/check-commit-authors.mjs --range A..B   # CI: PR commits only
 *   node scripts/check-commit-authors.mjs --commits SHA  # explicit SHAs
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG_PATH = join(ROOT, "commit-authors.json");
const ZERO_SHA = /^0+$/;

function loadAllowedEmails() {
  const raw = JSON.parse(readFileSync(CONFIG_PATH, "utf8"));
  const list = raw.allowedAuthorEmails;
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error(`${CONFIG_PATH} must contain a non-empty allowedAuthorEmails array`);
  }
  return new Set(list.map((email) => String(email).trim().toLowerCase()));
}

function git(args, options = {}) {
  return execFileSync("git", args, {
    encoding: "utf8",
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  }).trim();
}

function parseArgs(argv) {
  const args = { mode: null, range: null, commits: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--pre-push") args.mode = "pre-push";
    else if (arg === "--range") {
      args.mode = "range";
      args.range = argv[++i];
    } else if (arg === "--commits") {
      args.mode = "commits";
      while (argv[i + 1] && !argv[i + 1].startsWith("--")) args.commits.push(argv[++i]);
    } else if (arg === "--help" || arg === "-h") args.mode = "help";
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return args;
}

function commitsFromRange(range) {
  if (!range) throw new Error("--range requires a git revision range");
  const out = git(["rev-list", "--reverse", "--no-merges", range]);
  return out ? out.split("\n").filter(Boolean) : [];
}

function commitsFromPrePush(stdin) {
  const shas = new Set();
  for (const line of stdin.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(/\s+/);
    if (parts.length < 4) continue;
    const localSha = parts[1];
    const remoteSha = parts[3];
    if (!localSha || ZERO_SHA.test(localSha)) continue;
    if (!remoteSha || ZERO_SHA.test(remoteSha)) {
      // New remote branch: only commits that are not already on a remote-tracking ref.
      const out = git(["rev-list", "--reverse", localSha, "--not", "--remotes"]);
      for (const sha of out ? out.split("\n").filter(Boolean) : []) shas.add(sha);
    } else {
      for (const sha of commitsFromRange(`${remoteSha}..${localSha}`)) shas.add(sha);
    }
  }
  return [...shas];
}

function inspectCommits(shas, allowed) {
  const blocked = [];
  for (const sha of shas) {
    const email = git(["log", "-1", "--format=%ae", sha]).toLowerCase();
    const subject = git(["log", "-1", "--format=%s", sha]);
    if (!allowed.has(email)) blocked.push({ sha, email, subject });
  }
  return blocked;
}

function printHelp() {
  process.stdout.write(`Check commit author emails against commit-authors.json

  --pre-push          Read git pre-push refs from stdin
  --range <rev-range> Check commits in a range (e.g. origin/main..HEAD)
  --commits <sha...>  Check specific commits
`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.mode || args.mode === "help") {
    printHelp();
    process.exit(args.mode === "help" ? 0 : 1);
  }

  const allowed = loadAllowedEmails();
  let shas = [];
  if (args.mode === "pre-push") {
    shas = commitsFromPrePush(readFileSync(0, "utf8"));
  } else if (args.mode === "range") {
    shas = commitsFromRange(args.range);
  } else {
    shas = args.commits;
  }

  const blocked = inspectCommits(shas, allowed);
  if (blocked.length === 0) {
    process.stdout.write(
      `Commit author check passed (${shas.length} commit${shas.length === 1 ? "" : "s"}).\n`,
    );
    return;
  }

  process.stderr.write("Commit author check failed. These commits are not allowed:\n");
  for (const item of blocked) {
    process.stderr.write(`  ${item.sha.slice(0, 12)}  ${item.email}  ${item.subject}\n`);
  }
  process.stderr.write(
    `Allowed author emails: ${[...allowed].join(", ")}\n` +
      "Set git config user.email to an allowed address and recreate the commits.\n",
  );
  process.exit(1);
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
}
