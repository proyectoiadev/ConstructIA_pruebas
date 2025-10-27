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
      clientPort: 3000,
      protocol: 'ws',
      host: 'localhost'
    },
    watch: {
      usePolling: true,
      interval: 1000
    },
    cors: true,
    allowedHosts: [
      'smartdocs-platform-1.preview.emergentagent.com',
      '.preview.emergentagent.com',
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
