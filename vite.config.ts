// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [
      VitePWA({
        registerType: "autoUpdate",
        workbox: { cleanupOutdatedCaches: true, clientsClaim: true, skipWaiting: true },
        includeAssets: ["favicon.ico", "robots.txt", "ClinicLogo/ClinicLogo.png"],
        manifest: {
          short_name: "ClinicDesk",
          name: "Dr. Ghule Dental Care",
          icons: [
            {
              src: "/ClinicLogo/ClinicLogo.png",
              sizes: "192x192 512x512",
              type: "image/png",
            },
          ],
          start_url: "/",
          display: "standalone",
          theme_color: "#2563eb",
          background_color: "#ffffff",
        },
      }),
    ],
    build: {
      sourcemap: false, // प्रोडक्शन बिल्डमध्ये सोर्स मॅप्स बंद ठेवणे (मूळ TypeScript कोड लपवणे)
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          manualChunks(id) {
            // मोठ्या लायब्ररी स्वतंत्र चंक्समध्ये वेगळ्या करणे (हार्ड रिफ्रेशचा वेग वाढवण्यासाठी)
            if (id.includes("node_modules/pdf-lib")) {
              return "vendor-pdf";
            }
            if (id.includes("node_modules/xlsx")) {
              return "vendor-xlsx";
            }
            if (id.includes("node_modules/@supabase")) {
              return "vendor-supabase";
            }
            if (id.includes("node_modules/lucide-react")) {
              return "vendor-icons";
            }
            if (id.includes("node_modules/@tanstack")) {
              return "vendor-tanstack";
            }
            if (id.includes("node_modules/react") || id.includes("node_modules/react-dom")) {
              return "vendor-react-core";
            }
          },
        },
      },
    },
  },
});