import tseslint from 'typescript-eslint';
export default [
  ...tseslint.configs.recommended,
  { ignores: ['src/generated/**'] },
  {
    rules: {
      'no-empty': ['error', { allowEmptyCatch: true }],
      '@typescript-eslint/no-unused-expressions': 'off',
    },
  },
];
