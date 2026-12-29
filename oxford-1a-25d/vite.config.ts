import { defineConfig } from 'vite';
import path from 'node:path';

export default defineConfig({
  base: './',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: path.resolve(__dirname, '../works/oxford_english_25d'),
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 4096,
  },
  server: {
    port: 5180,
    host: '0.0.0.0',
  },
  preview: {
    port: 5180,
    host: '0.0.0.0',
  },
});
