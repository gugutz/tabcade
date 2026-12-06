import { defineConfig } from 'astro/config';

// Static output.
export default defineConfig({
  site: 'https://tabcade.app',
  trailingSlash: 'never',
  build: { format: 'file' },
  // Indies now live in the main catalog; old links open it with the Indie filter on.
  redirects: { '/indies': '/?indie' },
});
