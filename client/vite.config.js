import { fileURLToPath } from 'node:url';

export default {
  root: fileURLToPath(new URL('.', import.meta.url)),
  esbuild: { jsx: 'automatic' },
  // assetsInlineLimit 0: small font files stay files. Inlined as data: URLs they would be blocked by the CSP (font-src 'self').
  build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0 },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
  },
};
