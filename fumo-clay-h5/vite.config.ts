import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: path.resolve(__dirname, '../works/fumo_ji'),
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks: {
          pixi: ['pixi.js'],
          react: ['react', 'react-dom'],
          storage: ['dexie', 'lz-string'],
        },
      },
    },
  },
  server: {
    port: 5179,
    host: '0.0.0.0',
  },
  preview: {
    port: 5179,
    host: '0.0.0.0',
  },
});
