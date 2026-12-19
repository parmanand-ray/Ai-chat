import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  // .env file + shell env dono se values padho
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  // Dev me /api calls ko local backend pe bhej do (proxy), taaki CORS ka jhanjhat na ho.
  // Backend alag port pe ho to VITE_PROXY_TARGET set karein, jaise http://localhost:5104
  const proxyTarget = env.VITE_PROXY_TARGET || "http://localhost:3000";

  return {
    plugins: [react(), tailwindcss()],
    // Markdown + syntax highlighter thoda bada hai (~170kB gzip), isliye warning limit badha di
    build: { chunkSizeWarningLimit: 700 },
    server: {
      proxy: {
        "/api": { target: proxyTarget, changeOrigin: true },
      },
    },
  };
});
