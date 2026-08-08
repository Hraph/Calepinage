import { defineConfig } from 'vite';

export default defineConfig({
  base: '/calepinage/',
  build: {
    outDir: 'dist',
    target: 'es2020',
  },
});
