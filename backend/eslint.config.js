import neostandard from 'neostandard';
import vitest from '@vitest/eslint-plugin';

export default [
  ...neostandard({
    semi: true,
  }),
  {
    files: ['tests/**'],
    plugins: {
      vitest,
    },
    rules: {
      ...vitest.configs.recommended.rules,
    },
    languageOptions: {
      globals: {
        ...vitest.environments.env.globals,
      },
    },
  }
];
