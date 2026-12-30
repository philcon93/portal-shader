#!/usr/bin/env node
/**
 * Capture every portal variant at desktop and phone sizes.
 * Reuses a preview server on the configured base URL, otherwise builds and
 * starts vite preview. Always exits within the configured timeout.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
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

function ensureBuild() {
  if (existsSync(join(ROOT, "dist/index.html"))) return;
  const result = spawnSync("pnpm", ["build"], { cwd: ROOT, stdio: "inherit" });
  if (result.status !== 0) {
    throw new Error("pnpm build failed before screenshots");
  }
}

function startPreview() {
  const child = spawn(
    "pnpm",
    ["preview", "--host", "127.0.0.1", "--port", "4173", "--strictPort"],
    {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    },
  );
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

async function waitForPortal(page, config) {
  await page.waitForSelector("canvas", { timeout: 20000 });
  await page.waitForFunction(
    (attribute) => document.documentElement.getAttribute(attribute) === "true",
    config.readyAttribute,
    { timeout: 20000 },
  );
}

async function capture(config) {
  const { chromium } = requireFromRoot("playwright");
  const outDir = join(ROOT, config.outDir);
  mkdirSync(outDir, { recursive: true });

  // Optional: point at a local Chromium when Google Chrome isn't installed.
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;
  const browser = await chromium.launch(
    executablePath ? { executablePath, headless: true } : { channel: "chrome", headless: true },
  );
  try {
    const page = await browser.newPage();
    await page.goto(config.baseUrl, { waitUntil: "domcontentloaded", timeout: 15000 });
    await waitForPortal(page, config);

    for (const viewport of config.viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await waitForPortal(page, config);

      for (const variant of config.variants) {
        // Keys avoid Playwright waiting on a busy WebGL main thread during click.
        await page.keyboard.press(variant.key);
        await waitForPortal(page, config);
        await page.waitForFunction(
          (label) =>
            document.querySelector('[role="tab"][aria-selected="true"]')?.textContent === label,
          variant.tab,
          { timeout: 10000 },
        );
        const file = join(outDir, `${variant.id}-${viewport.width}x${viewport.height}.png`);
        await page.screenshot({ path: file, fullPage: false });
        process.stdout.write(`wrote ${file}\n`);
      }
    }
  } finally {
    await browser.close();
  }
}

async function main() {
  const config = loadConfig();
  const timeoutMs = Number(config.timeoutMs) || 180000;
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
          ensureBuild();
          started = startPreview();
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
