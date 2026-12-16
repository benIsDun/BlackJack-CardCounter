import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4194";
export default defineConfig({
  testDir: "./tests/ui",
  workers: 2,
  use: { baseURL, screenshot: "only-on-failure", reducedMotion: "reduce" },
  webServer: {
    command: "npm --prefix apps/frontend run build && npm --prefix apps/frontend run preview -- --host 127.0.0.1 --port 4194 --strictPort",
    env: { VITE_API_URL: "" },
    timeout: 120000,
    url: baseURL,
  },
});
