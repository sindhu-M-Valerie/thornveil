import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base must match the repo name so assets resolve on GitHub Pages
// (https://<user>.github.io/thornveil/).
export default defineConfig({
  base: '/thornveil/',
  plugins: [react()],
  server: { host: '0.0.0.0' },
});
