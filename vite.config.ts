import { defineConfig } from 'vite'
import pkg from './package.json'
import vercel from './vercel.json'

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [{
    name: 'zhiyao-release',
    transformIndexHtml() {
      if (mode !== 'android') return
      const policy = vercel.headers[0].headers[0].value.replace(/; frame-ancestors [^;]+/, '')
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }]
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'resource-version.json',
        source: JSON.stringify({ version: pkg.releaseVersion, bridgeApi: 1, channel: mode === 'android' ? 'bundled' : 'web' }),
      })
    },
  }],
}))
