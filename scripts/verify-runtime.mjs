import { spawn } from "node:child_process";

const api = start("pnpm", ["--filter", "@issuepilot/api", "exec", "tsx", "src/main.ts"]);
const web = start("pnpm", ["--dir", "apps/web", "exec", "vite", "--host", "127.0.0.1", "--configLoader", "runner"]);

try {
  const readiness = await waitForJson("http://127.0.0.1:4000/readyz", 30000);
  if (!readiness.ok || !readiness.checks?.database || !readiness.checks?.redis) {
    throw new Error(`API readiness failed: ${JSON.stringify(readiness)}`);
  }

  const html = await waitForText("http://127.0.0.1:5173", 30000);
  if (!html.includes("IssuePilot")) {
    throw new Error("Web root did not include IssuePilot.");
  }

  console.log("Runtime verification passed.");
  console.log(`API readiness: ${JSON.stringify(readiness)}`);
  console.log("Web root: reachable");
} finally {
  await Promise.all([stop(api), stop(web)]);
}

function start(command, args) {
  const child = spawn(command, args, {
    cwd: process.cwd(),
    shell: true,
    stdio: ["ignore", "pipe", "pipe"]
  });

  child.stdout.on("data", (chunk) => process.stdout.write(prefix(chunk, command)));
  child.stderr.on("data", (chunk) => process.stderr.write(prefix(chunk, command)));
  return child;
}

async function waitForJson(url, timeoutMs) {
  const response = await waitForResponse(url, timeoutMs);
  return response.json();
}

async function waitForText(url, timeoutMs) {
  const response = await waitForResponse(url, timeoutMs);
  return response.text();
}

async function waitForResponse(url, timeoutMs) {
  const startedAt = Date.now();
  let lastError;

  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetchWithTimeout(url, 2500);
      if (response.ok) {
        return response;
      }

      lastError = new Error(`${url} returned ${response.status}`);
    } catch (error) {
      lastError = error;
    }

    await delay(500);
  }

  throw lastError ?? new Error(`${url} did not respond within ${timeoutMs}ms.`);
}

async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function stop(child) {
  if (child.exitCode !== null) {
    return;
  }

  if (process.platform === "win32") {
    await new Promise((resolve) => {
      spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
        shell: true,
        stdio: "ignore"
      }).on("exit", resolve);
    });
    return;
  }

  child.kill("SIGTERM");
}

function prefix(chunk, name) {
  return String(chunk)
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => `[${name}] ${line}\n`)
    .join("");
}
