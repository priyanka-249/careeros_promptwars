/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    // three.js is ~530 kB raw / ~130 kB gzip, but lazy-loaded in its own chunk.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8080' },
  },
  test: {
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    environment: 'node',
    coverage: {
      include: ['src/**', 'server/**', 'shared/**'],
      // Boot files and the WebGL scene (jsdom has no WebGL; its pure layout model is tested) are left out.
      exclude: ['src/main.tsx', 'server/index.ts', 'src/three/Constellation.tsx', 'src/**/*.json'],
      reporter: ['text', 'text-summary'],
      // CI fails if coverage drops below these floors.
      thresholds: {
        statements: 93,
        branches: 82,
        functions: 92,
        lines: 95,
        'src/core/**': { statements: 97, branches: 86 },
        'server/**': { statements: 97, branches: 88 },
      },
    },
  },
});
