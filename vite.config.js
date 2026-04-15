import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxyTarget = env.VITE_PROXY_TARGET || 'https://b-chatseguro.onrender.com'
  const apiProxy = {
    '/api': {
      target: proxyTarget,
      changeOrigin: true,
      secure: false,
      rewrite: path => path.replace(/^\/api/, ''),
    },
  }

  return {
    plugins: [react()],
    server: {
      proxy: apiProxy,
    },
    preview: {
      proxy: apiProxy,
    },
  }
})
