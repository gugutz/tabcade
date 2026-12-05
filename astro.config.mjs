import { defineConfig } from 'astro/config';

// Static output. Provisional workers.dev address until a domain is chosen.
export default defineConfig({
  site: 'https://tabcade.gugutz.workers.dev',
  trailingSlash: 'never',
  build: { format: 'file' },
  // Indies now live in the main catalog; old links open it with the Indie filter on.
  redirects: { '/indies': '/?indie' },
});
