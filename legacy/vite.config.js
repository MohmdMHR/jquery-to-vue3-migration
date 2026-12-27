import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';

// Strangler fig: the Vue islands live in ../app/src and are bundled here, into
// public/build, so Blade pages load them with @vite. Legacy jQuery files are
// NOT part of this build (they stay in public/legacy-assets until retired).
export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/js/islands.ts'],
            refresh: true,
        }),
        vue({ template: { transformAssetUrls: { base: null, includeAbsolute: false } } }),
        tailwindcss(),
    ],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('../app/src', import.meta.url)),
            '@contracts': fileURLToPath(new URL('../contracts', import.meta.url)),
        },
    },
    server: {
        // a hostname, not an IP: CSP source lists cannot hold IPv6 literals like [::1] (R10-04)
        host: 'localhost',
        port: 5174,
        strictPort: true,
        hmr: { host: 'localhost' },
        watch: { ignored: ['**/storage/framework/views/**'] },
    },
});
