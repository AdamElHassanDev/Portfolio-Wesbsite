import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import { defineConfig, globalIgnores } from 'eslint/config';
import ts from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist', '.astro', 'node_modules', 'public', 'playwright-report', 'test-results']),
  js.configs.recommended,
  ts.configs.strict,
  astro.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      // TypeScript already knows which names exist.
      'no-undef': 'off',
      // Playwright reads from the first parameter which fixtures a function needs, even if it needs none.
      'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }],
    },
  },
);
