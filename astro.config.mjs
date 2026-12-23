import { defineConfig } from "astro/config";

// Static HTML only. BASE_PATH keeps GitHub Pages project subpaths working later.
export default defineConfig({
  output: "static",
  trailingSlash: "always",
  base: process.env.BASE_PATH || "/",
});
