import index from "../index.html";
import { handleCorsProxy } from "./corsProxy";

const workers: Record<string, string> = {
  "decoder.worker.js": "./src/util/mp3/decoder.worker.ts",
  "gme.worker.js": "./src/util/gme/gme.worker.ts",
};

const port = Number(process.env.PORT ?? 5173);

const server = Bun.serve({
  port,
  development: {
    hmr: true,
    console: true,
  },
  routes: {
    "/": index,
  },
  async fetch(req) {
    const pathname = new URL(req.url).pathname;
    if (pathname === "/cors-proxy") {
      return await handleCorsProxy(req);
    }
    const workerName = pathname.split("/").pop() ?? "";
    const entrypoint = workers[workerName];
    if (entrypoint !== undefined) {
      const result = await Bun.build({
        entrypoints: [entrypoint],
        target: "browser",
      });
      if (!result.success) {
        return new Response(result.logs.map((l) => l.message).join("\n"), {
          status: 500,
        });
      }
      const [output] = result.outputs;
      return new Response(output, {
        headers: { "Content-Type": "application/javascript; charset=utf-8" },
      });
    }
    return new Response("Not Found", { status: 404 });
  },
});

console.log(`Dev server running at ${server.url}`);
