import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from '@nimtech/nimpress/plugin'

export default defineConfig({
  title: 'marblocks',
  contentDir: 'docs',
  theme: 'glass',
  vite: {
    resolve: {
      alias: [
        { find: /^@nimling\/marblocks$/, replacement: fileURLToPath(new URL('./src/index.ts', import.meta.url)) },
        { find: /^@nimling\/marblocks\/(svelte|core)$/, replacement: fileURLToPath(new URL('./src/$1/index.ts', import.meta.url)) },
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) }
      ]
    }
  }
})
