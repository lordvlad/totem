import { join, resolve } from "node:path";
import { handleCorsProxy } from "./corsProxy";

const distDir = resolve("dist");
const port = Number(process.env.PORT ?? 4173);

const server = Bun.serve({
  port,
  async fetch(req) {
    const pathname = new URL(req.url).pathname;
    if (pathname === "/cors-proxy") {
      return await handleCorsProxy(req);
    }
    const relativePath = pathname === "/" ? "index.html" : pathname.slice(1);
    const filePath = resolve(join(distDir, relativePath));
    if (!filePath.startsWith(distDir)) {
      return new Response("Forbidden", { status: 403 });
    }
    const file = Bun.file(filePath);
    if (await file.exists()) {
      return new Response(file);
    }
    return new Response(Bun.file(join(distDir, "index.html")));
  },
});

console.log(`Preview server running at ${server.url}`);
