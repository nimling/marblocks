import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from '@nimtech/nimpress/plugin'

export default defineConfig({
  title: 'marblocks',
  contentDir: '.nimpress',
  theme: 'glass',
  vite: {
    resolve: {
      alias: [
        { find: /^@nimling\/marblocks$/, replacement: fileURLToPath(new URL('./src/index.ts', import.meta.url)) },
        { find: /^@nimling\/marblocks\/(svelte|react|element|core|collab)$/, replacement: fileURLToPath(new URL('./src/$1/index.ts', import.meta.url)) },
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) }
      ]
    }
  },
  modules: [
    {
      name: 'marblocks',
      framework: 'vue',
      source: './src/components',
      package: '@nimling/marblocks',
      css: ['./src/blockedit.css']
    },
    {
      name: 'marblocks-svelte',
      framework: 'svelte',
      source: './src/svelte/components',
      package: '@nimling/marblocks/svelte',
      css: ['./src/blockedit.css']
    },
    {
      name: 'marblocks-react',
      framework: 'react',
      source: './src/react/components',
      package: '@nimling/marblocks/react',
      css: ['./src/blockedit.css']
    }
  ]
})
