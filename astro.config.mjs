import { defineConfig } from 'astro/config';

// Static output.
export default defineConfig({
  site: 'https://tabcade.app',
  trailingSlash: 'never',
  build: { format: 'file' },
  // English at the root, Brazilian Portuguese under /pt. Pages live in src/pages/[...lang]/.
  i18n: {
    locales: ['en', { path: 'pt', codes: ['pt-BR'] }],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },
  // Indies now live in the main catalog; old links open it with the Indie filter on.
  redirects: { '/indies': '/all?indie' },
});
