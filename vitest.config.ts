import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    environmentOptions: { jsdom: { url: "https://jobboard-sao.polyu.edu.hk/jobs" } },
    clearMocks: true,
  },
});
