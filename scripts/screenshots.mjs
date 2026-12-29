#!/usr/bin/env node
/**
 * Capture configured routes at desktop and mobile sizes.
 * Reuses a server on the configured base URL, otherwise starts the Vite app.
 * Always exits within the configured timeout.
 */
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG_PATH = join(ROOT, "scripts/screenshots.config.json");
const requireFromRoot = createRequire(join(ROOT, "package.json"));

function loadConfig() {
  return JSON.parse(readFileSync(CONFIG_PATH, "utf8"));
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function isReachable(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000), redirect: "manual" });
    return response.status > 0;
  } catch {
    return false;
  }
}

async function waitForServer(url, deadline) {
  while (Date.now() < deadline) {
    if (await isReachable(url)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Server at ${url} did not become ready`);
}

function startApp() {
  const child = spawn("pnpm", ["dev", "--host", "127.0.0.1", "--port", "5173"], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  child.stdout?.on("data", () => {});
  child.stderr?.on("data", () => {});
  return child;
}

function stopApp(child) {
  if (!child?.pid) return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    try {
      child.kill("SIGTERM");
    } catch {
      // already exited
    }
  }
}

function routeSlug(route) {
  if (route === "/") return "home";
  return route.replace(/^\//, "").replace(/[^\w.-]+/g, "-") || "home";
}

async function capture(config) {
  const { chromium } = requireFromRoot("playwright");
  const outDir = join(ROOT, config.outDir);
  mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const viewport of config.viewports) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
      });
      const page = await context.newPage();
      for (const route of config.routes) {
        const url = new URL(route, config.baseUrl).toString();
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
        if (config.readySelector) {
          await page.waitForSelector(config.readySelector, { timeout: 15000 });
          await page.waitForFunction(
            (selector) => {
              const node = document.querySelector(selector);
              return Boolean(node && "width" in node && node.width > 0);
            },
            config.readySelector,
            { timeout: 15000 },
          );
          // First WebGL frames can lag behind canvas mount, especially at phone size.
          await new Promise((resolve) => setTimeout(resolve, 2500));
        }
        const file = join(outDir, `${routeSlug(route)}-${viewport.name}.png`);
        await page.screenshot({ path: file, fullPage: true });
        process.stdout.write(`wrote ${file}\n`);
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

async function main() {
  const config = loadConfig();
  const timeoutMs = Number(config.timeoutMs) || 90000;
  const deadline = Date.now() + timeoutMs;
  let started = null;

  const hardExit = setTimeout(() => {
    process.stderr.write(`screenshots timed out after ${timeoutMs}ms\n`);
    stopApp(started);
    process.exit(1);
  }, timeoutMs);

  try {
    await withTimeout(
      (async () => {
        if (!(await isReachable(config.baseUrl))) {
          started = startApp();
          await waitForServer(config.baseUrl, deadline);
        }
        await capture(config);
      })(),
      timeoutMs,
      "screenshots",
    );
  } finally {
    clearTimeout(hardExit);
    stopApp(started);
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : error}\n`);
  process.exit(1);
});
