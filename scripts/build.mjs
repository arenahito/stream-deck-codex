import { mkdir, rm } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import "./generate-icons.mjs";

const root = dirname(fileURLToPath(import.meta.url)).replace(/\\scripts$/, "");
const outdir = `${root}/com.github.arenahito.codex.sdPlugin/bin`;

await mkdir(outdir, { recursive: true });
await rm(`${outdir}/plugin.mjs`, { force: true });
await rm(`${outdir}/plugin.mjs.map`, { force: true });

await build({
  bundle: true,
  entryPoints: [`${root}/src/plugin.ts`],
  external: [],
  format: "cjs",
  logLevel: "info",
  outfile: `${outdir}/plugin.js`,
  platform: "node",
  sourcemap: true,
  target: "node24",
});
