import { defineConfig } from 'vite';

export default defineConfig({
  server: { host: '0.0.0.0', allowedHosts: true },
  build: {
    // Ядро Three.js поставляется единым модулем; отдельный vendor-чанк кэшируется браузером.
    chunkSizeWarningLimit: 550,
    rollupOptions: {
      output: {
        manualChunks: {
          'three-core': ['three'],
          'three-controls': ['three/addons/controls/OrbitControls.js'],
        },
      },
    },
  },
});
