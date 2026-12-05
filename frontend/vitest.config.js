import { defineConfig } from 'vitest/config';

// Tests run in Node by default. Component/DOM tests opt in with a
// `// @vitest-environment jsdom` comment at the top of the file.
export default defineConfig({
    test: {
        environment: 'node',
        include: ['src/**/*.test.{js,jsx}'],
    },
});
