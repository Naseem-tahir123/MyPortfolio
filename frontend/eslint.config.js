import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';

export default [
    { ignores: ['dist', 'node_modules', 'public'] },
    js.configs.recommended,
    jsxA11y.flatConfigs.recommended,
    {
        files: ['src/**/*.{js,jsx}'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            globals: globals.browser,
            parserOptions: { ecmaFeatures: { jsx: true } },
        },
        plugins: { 'react-hooks': reactHooks },
        rules: {
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'warn',
            // Capitalised names are dynamic JSX tags (`as: Tag`), which core no-unused-vars cannot see.
            'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]', argsIgnorePattern: '^[A-Z_]' }],
        },
    },
    {
        files: ['src/**/*.test.{js,jsx}'],
        languageOptions: { globals: { ...globals.browser, ...globals.node } },
    },
    {
        files: ['scripts/**/*.mjs', '*.config.js'],
        languageOptions: { globals: globals.node },
    },
];
