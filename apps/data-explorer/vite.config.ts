import { defineConfig, type Plugin } from "vite";
import { config } from "dotenv";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { getRequestListener } from "@hono/node-server";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Load .env from sample-runner (shared Azure credentials)
config({ path: resolve(__dirname, "../sample-runner/.env") });
// Also load local .env if it exists
config({ path: resolve(__dirname, ".env") });

function honoPlugin(): Plugin {
  return {
    name: "hono-api-server",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();

        const { default: api } = await server.ssrLoadModule(
          resolve(__dirname, "server/index.ts"),
        );

        const listener = getRequestListener(api.fetch);
        listener(req, res);
      });
    },
  };
}

export default defineConfig({
  plugins: [honoPlugin()],
  server: {
    port: 3000,
  },
});
