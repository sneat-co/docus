// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// https://astro.build/config
export default defineConfig({
  // Used for canonical URLs, Open Graph URLs, and the generated sitemap.
  // Custom domain: no repo-name base path needed.
  site: "https://documentus.app",
  output: "static",
  outDir: "./dist",
  integrations: [sitemap()],
});
