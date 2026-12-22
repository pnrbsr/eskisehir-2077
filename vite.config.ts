import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { existsSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = realpathSync(fileURLToPath(new URL('.', import.meta.url)))
function fileBoundary(): Plugin {
  let cache = ''
  const inside = (path: string) => {
    try {
      const file = realpathSync(path)
      return [root, cache].filter(Boolean).some(base => {
        let canonical: string
        try { canonical = realpathSync(base) } catch { return false }
        const part = relative(canonical, file)
        return part === '' || (!isAbsolute(part) && part !== '..' && !part.startsWith('..' + sep))
      })
    } catch { return false }
  }
  return {
    name: 'omeruta:generated-app-files',
    enforce: 'pre',
    configResolved(config) {
      cache = config.cacheDir
      config.server.fs.allow.push(cache)
    },
    // Runs before Vite's loaders, including its safeModulePaths exception.
    load(id) {
      if (id.startsWith('\0')) return null
      const file = id.split(/[?#]/, 1)[0]
      if (isAbsolute(file) && existsSync(file) && !inside(file)) throw new Error('Preview file is outside this app')
      return null
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        let path: string
        try { path = decodeURIComponent((req.url ?? '/').split(/[?#]/, 1)[0]) }
        catch { res.statusCode = 400; res.end(); return }
        // Virtual modules have no file body; their resolved loads still pass the guard above.
        if (path === '/@vite/client' || path === '/@vite/env' || path === '/@react-refresh' || path.startsWith('/@id/')) { next(); return }
        const fsPath = path.slice(5)
        const file = path.startsWith('/@fs/') ? (isAbsolute(fsPath) ? fsPath : '/' + fsPath) : resolve(root, '.' + path)
        const part = relative(root, file)
        const local = part === '' || (!isAbsolute(part) && part !== '..' && !part.startsWith('..' + sep))
        // Vite waits for optimized modules that have not been written yet.
        // Permit only missing cache children whose existing ancestor is contained.
        const cachePart = relative(cache, file)
        let ancestor = file
        while (!existsSync(ancestor) && dirname(ancestor) !== ancestor) ancestor = dirname(ancestor)
        const pendingCache = !existsSync(file) && !isAbsolute(cachePart) && cachePart !== '..' && !cachePart.startsWith('..' + sep) && inside(ancestor)
        const missingRoute = !path.startsWith('/@') && !path.startsWith('/__open-in-editor') && local && !existsSync(file)
        if (!path.includes('\0') && (inside(file) || pendingCache || missingRoute)) { next(); return }
        res.statusCode = 403
        res.end('Preview file is outside this app')
      })
    },
  }
}
export default defineConfig({
  root,
  plugins: [fileBoundary(), react()],
  // Never inherit a parent monorepo's allow list or PostCSS configuration.
  server: { fs: { strict: true, allow: [root] } },
  css: { postcss: { plugins: [] } },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
})
