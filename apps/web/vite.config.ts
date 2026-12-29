import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { nitro } from 'nitro/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Pictures and fonts keep their names between releases, so browsers may reuse them for a day
// and refresh them in the background for a week. Vite's own hashed files are cached for good.
const reuse = { headers: { 'cache-control': 'public, max-age=86400, stale-while-revalidate=604800' } }

// Temporary: public/link-test.html finds out which links can leave LinkedIn's built-in browser.
const linkTest = {
  '/link-test-open': { redirect: { to: 'intent://www.fidelapp.et/link-test.html?from=6#Intent;scheme=https;package=com.android.chrome;end', status: 302 as const } },
  '/link-test-file.txt': { headers: { 'content-disposition': 'attachment; filename="fidel-test.txt"', 'content-type': 'application/octet-stream' } },
}

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [devtools(), tailwindcss(), tanstackStart(), nitro({ routeRules: { '/landing/**': reuse, '/characters/**': reuse, '/quest/characters/**': reuse, ...linkTest } }), viteReact()],
})

export default config
