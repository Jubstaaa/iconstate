import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { defineConfig } from 'vite'

const host = process.env.TAURI_DEV_HOST

export default defineConfig({
    clearScreen: false,

    plugins: [react(), tailwindcss()],

    resolve: {
        alias: {
            '@': path.resolve(import.meta.dirname, './src'),
            '@test': path.resolve(import.meta.dirname, './test'),
        },
    },

    server: {
        host: host ? host : false,
        port: 1420,
        strictPort: true,
        watch: {
            ignored: ['**/src-tauri/**'],
        },
        ...(host ? { ws: { host, port: 1421, protocol: 'ws' } } : {}),
    },
})
