import { defineConfig } from 'vite'
export default defineConfig({base:'./',server:{host:'127.0.0.1',port:4177}, preview:{host:'127.0.0.1',port:4177},build:{rollupOptions:{output:{manualChunks(id){if(id.includes('/node_modules/three/'))return 'three';if(id.includes('/node_modules/react')||id.includes('/node_modules/scheduler/'))return 'react'}}},chunkSizeWarningLimit:720}})
