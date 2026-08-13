import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Caminhos relativos: o build estático abre de qualquer subpasta ou host.
  base: "./",
});
