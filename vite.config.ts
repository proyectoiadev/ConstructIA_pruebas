import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: false,
    hmr: {
      clientPort: 3000
    },
    watch: {
      usePolling: true,
      interval: 1000
    },
    allowedHosts: [
      '14b4ce13-9385-49f6-9209-445c5785241a.preview.emergentagent.com',
      '.emergentagent.com',
      'localhost'
    ]
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: false
  }
});
