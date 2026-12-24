import js from '@eslint/js';
import ts from 'typescript-eslint';
import astro from 'eslint-plugin-astro';

export default ts.config(
  { ignores: ['dist', '.astro', 'node_modules', 'public'] },
  js.configs.recommended,
  ...ts.configs.strict,
  ...astro.configs.recommended,
  { rules: { '@typescript-eslint/no-non-null-assertion': 'off', 'no-undef': 'off' } },
);
