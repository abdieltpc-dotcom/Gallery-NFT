import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 3000,
    proxy: {
      '/ipfs-proxy/pinata': {
        target: 'https://gateway.pinata.cloud',
        changeOrigin: true,
        followRedirects: true,
        rewrite: (path) => path.replace(/^\/ipfs-proxy\/pinata/, ''),
      },
      '/ipfs-proxy/lighthouse': {
        target: 'https://gateway.lighthouse.storage',
        changeOrigin: true,
        followRedirects: true,
        rewrite: (path) => path.replace(/^\/ipfs-proxy\/lighthouse/, ''),
      },
      '/ipfs-proxy/nftstorage': {
        target: 'https://nftstorage.link',
        changeOrigin: true,
        followRedirects: true,
        rewrite: (path) => path.replace(/^\/ipfs-proxy\/nftstorage/, ''),
      },
      '/ipfs-proxy/dweb': {
        target: 'https://dweb.link',
        changeOrigin: true,
        followRedirects: true,
        rewrite: (path) => path.replace(/^\/ipfs-proxy\/dweb/, ''),
      },
      '/ipfs-proxy/ipfsio': {
        target: 'https://ipfs.io',
        changeOrigin: true,
        followRedirects: true,
        rewrite: (path) => path.replace(/^\/ipfs-proxy\/ipfsio/, ''),
      },
      '/ipfs-proxy/filebase': {
        target: 'https://ipfs.filebase.io',
        changeOrigin: true,
        followRedirects: true,
        rewrite: (path) => path.replace(/^\/ipfs-proxy\/filebase/, ''),
      },
    },
  },
})