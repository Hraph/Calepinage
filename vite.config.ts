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
  },
});
