import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

function seoLandingIndex(): Plugin {
  function rewrite(url: string | undefined): string | undefined {
    if (!url) return url;
    const [path, query] = url.split("?");
    if (path === "/about/" || path === "/en/about/") {
      return `${path}index.html${query ? `?${query}` : ""}`;
    }
    return url;
  }

  return {
    name: "serve-seo-landing-index",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        req.url = rewrite(req.url);
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        req.url = rewrite(req.url);
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), seoLandingIndex()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: process.env.VITE_API_TARGET ?? "http://localhost:4000",
        changeOrigin: true,
      },
    },
  },
});
