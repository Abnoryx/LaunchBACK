import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { fileURLToPath } from 'node:url'
export default defineConfig({ build: { outDir: '../public/planner', emptyOutDir: true }, plugins: [react(), tailwindcss(), viteSingleFile()], resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } } })
