// Flat ESLint config (ESLint 9). Two flavors of code live here:
//  1. Browser code  -> apps/web
//  2. Node code     -> apps/api, packages/shared, scripts/
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import prettierConfig from 'eslint-config-prettier';
import designSystemPlugin from './scripts/eslint-plugin-design-system.js';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      '.npm-cache/**',
      '**/qa-screenshots/**',
    ],
  },

  // Baseline rules for every JS/TS file in the repo.
  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    linterOptions: {
      reportUnusedDisableDirectives: true,
    },
    rules: {
      // Rule 7 of the project rules: no `any` without an explicit reason comment.
      '@typescript-eslint/no-explicit-any': 'warn',
      // Prefer `import type { X }` — required by verbatimModuleSyntax.
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      // Unused vars are an error, but allow `_`-prefixed intentional throwaways.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      'no-console': 'off',
    },
  },

  // apps/web — browser environment + React rules + design system rules.
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      'design-system': designSystemPlugin,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-hooks/set-state-in-effect': 'off',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'design-system/no-arbitrary-tailwind': 'error',
      'design-system/no-inline-sizing': 'error',
    },
  },

  // apps/api, packages/shared, scripts — Node environment.
  {
    files: ['apps/api/**/*.ts', 'packages/shared/**/*.ts', 'scripts/**/*.{mjs,ts,js}'],
    languageOptions: {
      globals: globals.node,
    },
  },

  // Config files themselves are plain Node scripts.
  {
    files: ['*.config.{js,mjs,ts}', '**/*.config.{js,mjs,ts}'],
    languageOptions: {
      globals: globals.node,
    },
  },

  // Must stay last: turns off stylistic rules that would fight Prettier.
  prettierConfig,
);
