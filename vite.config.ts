/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base path pour GitHub Pages : https://hraph.github.io/calepinage/
export default defineConfig({
  base: '/calepinage/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    target: 'es2020',
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // The bare `konva` entry (`index-node.js`) pulls in the native `canvas`
    // module, which jsdom lacks — remap only the bare specifier to the browser
    // build (leave sub-path imports like `konva/lib/Core.js` untouched).
    alias: [{ find: /^konva$/, replacement: 'konva/lib/index.js' }],
  },
});
