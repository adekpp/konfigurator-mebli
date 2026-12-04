import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Zależności workerów muszą być gotowe przed pierwszym kliknięciem eksportu w trybie dev.
  optimizeDeps: { include: ['comlink', 'fflate', 'pdfmake/build/pdfmake.js', 'write-excel-file/universal'] },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
