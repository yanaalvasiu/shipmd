import { defineConfig } from 'astro/config'
import preact from '@astrojs/preact'

export default defineConfig({
  site: 'https://example.com', // TODO: set domain
  outDir: './dist/site',
  integrations: [preact()],
  devToolbar: { enabled: false },
})
