import { defineConfig } from 'vitest/config';

// Pure helper tests run in Node. Spec 14 switches to jsdom when component tests land.
export default defineConfig({
    test: {
        environment: 'node',
        include: ['src/**/*.test.{js,jsx}'],
    },
});
