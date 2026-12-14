import { fileURLToPath } from "node:url"
import { resolve } from "node:path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

const port = Number(process.env.VITE_PORT || 8443)
const proxy = {
  "/api": { target: `http://127.0.0.1:${process.env.PORT || 3001}` },
}

export default defineConfig(({ mode }) => ({
  optimizeDeps: { entries: ["index.html"] },
  build: { assetsInlineLimit: mode === "pages" ? 32768 : 4096 },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    proxy,
    watch: { ignored: ["**/data/**", "**/.cache/**"] },
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/data/**",
        "**/.cache/**",
        "**/.pnpm-store/**",
        resolve(process.env.DATA_DIR || "./data").replace(/\\/g, "/") + "/**",
      ],
    },
    host: "0.0.0.0",
    port,
    strictPort: true,
  },
  preview: { proxy, host: "0.0.0.0", port },
}))
