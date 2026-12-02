import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // One React only: a package resolved against another React copy in the
  // workspace (the main site's) would otherwise bundle it a second time.
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  build: {
    minify: 'esbuild',
  },
});
