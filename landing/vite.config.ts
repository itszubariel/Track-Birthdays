import { defineConfig } from "vite";
import { resolve } from "path";
import vercel from "./vercel.json";

export default defineConfig({
  root: ".",
  plugins: [
    {
      name: "vercel-rewrites",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          const path = req.url?.split("?")[0];
          const rewrite = vercel.rewrites.find((r) => r.source === path);
          if (rewrite) req.url = rewrite.destination;
          next();
        });
      },
    },
  ],
  build: {
    outDir: "dist",
    rollupOptions: {
      input: {
        index: resolve(__dirname, "index.html"),
        assets: resolve(__dirname, "pages/assets.html"),
        changelog: resolve(__dirname, "pages/changelog.html"),
        contact: resolve(__dirname, "pages/contact.html"),
        help: resolve(__dirname, "pages/help.html"),
        license: resolve(__dirname, "pages/license.html"),
        policy: resolve(__dirname, "pages/policy.html"),
        terms: resolve(__dirname, "pages/terms.html"),
      },
      output: {
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash].[ext]",
      },
    },
  },
});
