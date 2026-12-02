import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  main: {
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/main/index.ts') } } },
  },
  preload: {
    build: {
      rollupOptions: {
        input: {
          shell: resolve(__dirname, 'src/preload/shell.ts'),
          leitor: resolve(__dirname, 'src/preload/leitor.ts'),
        },
        output: { format: 'cjs', entryFileNames: '[name].js' },
      },
    },
  },
  renderer: {
    root: resolve(__dirname, 'src'),
    publicDir: resolve(__dirname, 'src/publico'),
    build: {
      rollupOptions: {
        input: {
          shell: resolve(__dirname, 'src/shell/index.html'),
          celular: resolve(__dirname, 'src/celular/index.html'),
        },
      },
    },
    resolve: { alias: { '@': resolve(__dirname, 'src/shell/src') } },
    plugins: [react(), tailwindcss()],
  },
})
