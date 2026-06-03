import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import https from 'node:https'
import http from 'node:http'
import type { Plugin } from 'vite'

/**
 * Vite middleware that server-side fetches signed download URLs so the browser
 * never hits them directly (avoids CORS — Azure Blob signed URLs have no
 * Access-Control-Allow-Origin header).
 *
 * Usage: GET /gh-download?url=<encodeURIComponent(signedUrl)>
 */
function downloadProxyPlugin(): Plugin {
  return {
    name: 'gh-download-proxy',
    configureServer(server) {
      server.middlewares.use('/gh-download', (req, res) => {
        const qs = req.url?.slice(1) ?? ''
        const target = new URLSearchParams(qs).get('url')
        if (!target) {
          res.statusCode = 400
          res.end('Missing url query param')
          return
        }

        let parsedUrl: URL
        try {
          parsedUrl = new URL(target)
        } catch {
          res.statusCode = 400
          res.end('Invalid url')
          return
        }

        // Only allow https: for security
        if (parsedUrl.protocol !== 'https:') {
          res.statusCode = 403
          res.end('Only https urls are allowed')
          return
        }

        const transport = parsedUrl.protocol === 'https:' ? https : http
        const upstream = transport.get(target, (upstreamRes) => {
          res.statusCode = upstreamRes.statusCode ?? 200
          const ct = upstreamRes.headers['content-type']
          if (ct) res.setHeader('Content-Type', ct)
          upstreamRes.pipe(res)
        })
        upstream.on('error', (err) => {
          res.statusCode = 502
          res.end(err.message)
        })
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), downloadProxyPlugin()],
  server: {
    proxy: {
      // Proxy /gh-api/* → https://api.github.com/*
      '/gh-api': {
        target: 'https://api.github.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/gh-api/, ''),
      },
    },
  },
})
