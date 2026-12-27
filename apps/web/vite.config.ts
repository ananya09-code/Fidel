import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { nitro } from 'nitro/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Pictures and fonts keep their names between releases, so browsers may reuse them for a day
// and refresh them in the background for a week. Vite's own hashed files are cached for good.
const reuse = { headers: { 'cache-control': 'public, max-age=86400, stale-while-revalidate=604800' } }

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [devtools(), tailwindcss(), tanstackStart(), nitro({ routeRules: { '/landing/**': reuse, '/characters/**': reuse, '/quest/characters/**': reuse } }), viteReact()],
})

export default config
