import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({ base: './', build: { target: 'esnext', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 9999 }, assetsInclude: ['**/*.glb'], plugins: [viteSingleFile()] });
