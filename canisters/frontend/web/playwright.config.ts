import { execFileSync } from "node:child_process";
import { defineConfig } from "@playwright/test";

// The local network takes the first free port from 8000 up (scripts/deploy.sh), so ask it.
function localUrl() {
  const cwd = new URL("../../../", import.meta.url).pathname;
  const net = JSON.parse(execFileSync("icp", ["network", "status", "--json"], { cwd, encoding: "utf8" }));
  return `http://web.local.localhost:${new URL(net.gateway_url).port}`;
}

// Runs against the locally deployed frontend canister (`icp deploy` first), so
// tests see the real certified responses and headers.
export default defineConfig({
  testDir: "tests",
  globalSetup: "./tests/support/global-setup.ts",
  reporter: "list",
  // Tests share one local canister's state (settings, admins, rate limits).
  workers: 1,
  use: {
    baseURL: process.env.BASE_URL ?? localUrl(),
    // The accounting canister keeps Swedish dates, so the browser does too, whatever the host zone.
    timezoneId: "Europe/Stockholm",
    launchOptions: { args: ["--disable-gpu"] },
  },
});
