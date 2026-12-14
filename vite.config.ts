import { defineConfig, loadEnv, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import season from "./landing/season.json";

function seasonDefault(): Plugin {
  return {
    name: "season-default",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "season.json",
        source: JSON.stringify(season),
      });
    },
  };
}

function localApi(): Plugin {
  return {
    name: "local-api",
    configureServer(server) {
      Object.assign(process.env, loadEnv(server.config.mode, process.cwd(), ""));
      server.middlewares.use("/api", async (req: any, res: any) => {
        const name = req.url.split("?")[0].slice(1);
        if (!/^[a-z-]+$/.test(name)) {
          res.statusCode = 404;
          return res.end();
        }
        try {
          let raw = "";
          for await (const chunk of req) raw += chunk;
          req.body = raw ? JSON.parse(raw) : {};
          res.status = (code: number) => ((res.statusCode = code), res);
          res.json = (body: unknown) => {
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify(body));
          };
          const mod = await server.ssrLoadModule(`/api/${name}.ts`);
          await mod.default(req, res);
        } catch (err) {
          console.error(err);
          res.statusCode = 500;
          res.end();
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [
    localApi(),
    seasonDefault(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      manifest: {
        name: "Track Birthdays",
        short_name: "Birthdays",
        description:
          "Track Birthdays helps you track birthdays of your friends and family with ease.",
        orientation: "portrait",
        id: "/",
        start_url: "/",
        display: "standalone",
        theme_color: "#0f0f0f",
        background_color: "#0f0f0f",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
      workbox: {
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        clientsClaim: false,
        skipWaiting: false,
        importScripts: ["/push-handler.js"],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.supabase\.co\/.*/,
            handler: "NetworkFirst",
            options: {
              cacheName: "supabase-cache",
              networkTimeoutSeconds: 10,
            },
          },
        ],
        additionalManifestEntries: [],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
});
