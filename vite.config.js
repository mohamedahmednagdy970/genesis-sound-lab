import { defineConfig } from 'vite';

export default defineConfig({
  // Electron and Capacitor both load the built app from a local folder.
  // Relative asset paths keep scripts and styles working in both.
  base: './',
  build: {
    outDir: 'www',
    emptyOutDir: true
  }
});
