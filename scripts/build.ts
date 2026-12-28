import { rm } from "node:fs/promises";

const outdir = "dist";
const gitHash = process.env.BUN_PUBLIC_GIT_HASH ?? "";
const isProd = process.env.NODE_ENV === "production";

await rm(outdir, { recursive: true, force: true });

const [appResult, workersResult] = await Promise.all([
  Bun.build({
    entrypoints: ["./index.html"],
    outdir,
    target: "browser",
    minify: true,
    publicPath: "./",
    define: {
      __GIT_HASH__: JSON.stringify(gitHash),
      __IS_PROD__: JSON.stringify(isProd),
    },
  }),
  Bun.build({
    entrypoints: [
      "./src/util/mp3/decoder.worker.ts",
      "./src/util/gme/gme.worker.ts",
    ],
    outdir,
    target: "browser",
    minify: true,
    naming: "[name].[ext]",
  }),
]);

for (const result of [appResult, workersResult]) {
  if (!result.success) {
    for (const log of result.logs) {
      console.error(log);
    }
    process.exit(1);
  }
}

for (const output of [...appResult.outputs, ...workersResult.outputs]) {
  const sizeKb = (output.size / 1024).toFixed(2);
  console.log(`${output.path} (${sizeKb} kB)`);
}
