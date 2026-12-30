import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '..', '');
  const target = `http://localhost:${env.PORT || 5050}`;
  return {
    plugins: [react(), tailwindcss()],
    build: {
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            vendor: ['axios', 'socket.io-client', 'react-hot-toast', 'lucide-react'],
          },
        },
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      // Same-origin in development, so the auth cookie works without cross-site settings.
      proxy: {
        '/api': { target },
        '/socket.io': { target, ws: true },
      },
    },
  };
});
