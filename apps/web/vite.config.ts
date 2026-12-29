import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { resolve } from 'node:path'
export default defineConfig(({ mode }) => {
  const envDir = resolve(import.meta.dirname, '../..')
  const endpoint = loadEnv(mode, envDir).VITE_SIGNALING_URL || 'http://localhost:3001'
  const url = new URL(endpoint)
  const dev = url.hostname === 'localhost' && url.protocol === 'http:'
  if (endpoint !== url.origin || !(url.protocol === 'https:' || (dev && !process.env.VERCEL)))
    throw Error('Set VITE_SIGNALING_URL to the exact HTTPS signaling origin')
  const ws = endpoint.replace(/^http/, 'ws')
  const policy = [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "worker-src 'self'",
    "media-src 'self' blob:",
    "connect-src 'self' " + endpoint + ' ' + ws,
  ].join('; ')
  return {
    envDir,
    plugins: [
      react(),
      tailwind(),
      {
        name: 'peerflow-csp',
        apply: 'build',
        transformIndexHtml: {
          order: 'post',
          handler: (html) =>
            html.replace(
              '<head>',
              '<head><meta http-equiv="Content-Security-Policy" content="' + policy + '"/>',
            ),
        },
      },
    ],
    build: { target: 'es2022' },
  }
})
