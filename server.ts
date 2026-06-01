import { z } from "zod";
import { bundleStyles } from "./bundle-css.ts";

const PortSchema = z.coerce.number().int().min(1).max(65535).default(3000);

const html = Bun.file("index.html");

const server = Bun.serve({
  port: PortSchema.parse(process.env.PORT),
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(html, {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }

    if (url.pathname === "/styles.css") {
      return bundleStyles().match(
        (blob) =>
          new Response(blob, {
            headers: { "content-type": "text/css; charset=utf-8" },
          }),
        (error) =>
          new Response(error.message, {
            status: 500,
            headers: { "content-type": "text/plain; charset=utf-8" },
          }),
      );
    }

    if (url.pathname === "/main.js") {
      const result = await Bun.build({
        entrypoints: ["src/main.ts"],
        target: "browser",
        sourcemap: "inline",
      });

      if (!result.success) {
        return new Response(result.logs.map((log) => log.message).join("\n"), {
          status: 500,
        });
      }

      return new Response(result.outputs[0], {
        headers: { "content-type": "text/javascript; charset=utf-8" },
      });
    }

    return new Response("Not found", { status: 404 });
  },
});

console.log(`WebGPU Game of Life running at ${server.url}`);
