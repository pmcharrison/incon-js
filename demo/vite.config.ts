import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";

const repoName = process.env.GITHUB_REPOSITORY?.split("/")[1];
const githubPagesBase =
  process.env.GITHUB_ACTIONS === "true" && repoName ? `/${repoName}/` : "/";

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  base: githubPagesBase,
  resolve: {
    alias: {
      "incon-js": fileURLToPath(new URL("../src/index.ts", import.meta.url))
    }
  }
});
