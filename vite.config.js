import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'azure-cosmos': ['@azure/cosmos'],
          'azure-blob': ['@azure/storage-blob'],
          'react-vendor': ['react', 'react-dom'],
        },
      },
    },
  },
})
