import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  plugins: [react()],
  server: { port: Number(process.env.PORT) || 5173 },
  build: {
    // three.js alone is ~700 KB; it is split out and cached, so this is expected.
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      // Two pages: the app, and the 404 page the host serves for unknown addresses.
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        notFound: fileURLToPath(new URL('./404.html', import.meta.url)),
      },
      output: {
        // Long-lived vendor chunks: app changes don't invalidate the heavy, stable libraries.
        // MediaPipe is not listed: it stays a lazy chunk loaded only when the camera turns on.
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 30 },
            {
              name: 'r3f',
              test: /node_modules[\\/](@react-three|postprocessing|three-stdlib|maath|camera-controls|troika[^\\/]*|zustand|its-fine|suspend-react)[\\/]/,
              priority: 20,
            },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
})
