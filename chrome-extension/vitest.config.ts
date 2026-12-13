import { defineConfig } from 'vitest/config';
import { WxtVitest } from 'wxt/testing/vitest-plugin';

export default defineConfig({
    // Sets up WXT's aliases (@/…), auto-imports and a fake `browser` for tests
    plugins: [WxtVitest()],
    test: {
        // Gives tests DOMParser and document, which the parser needs
        environment: 'jsdom',
    },
});
