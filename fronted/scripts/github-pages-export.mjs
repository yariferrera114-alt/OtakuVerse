import { copyFileSync, existsSync, writeFileSync } from "node:fs";
import path from "node:path";

const outputDirectory = path.resolve("out");
const index = path.join(outputDirectory, "index.html");
const fallback = path.join(outputDirectory, "404.html");

if (!existsSync(index)) {
  throw new Error("GitHub Pages export is missing out/index.html");
}

copyFileSync(index, fallback);
writeFileSync(path.join(outputDirectory, ".nojekyll"), "");
console.log("[github-pages] Created SPA fallback and .nojekyll");
