import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  optimizeDeps: {
    include: ['lucide', 'three', 'three/addons/loaders/GLTFLoader.js', 'three/addons/utils/SkeletonUtils.js'],
  },
  server: { watch: { ignored: ['**/test-results/**', '**/deliverables/**'] } },
})
