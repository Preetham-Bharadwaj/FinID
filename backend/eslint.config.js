import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  {
    languageOptions: { globals: globals.node },
    rules: { 'no-unused-vars': ['error', { args: 'after-used', argsIgnorePattern: '^(req|res|next|tx)$' }], eqeqeq: ['error', 'always', { null: 'ignore' }] },
  },
];
