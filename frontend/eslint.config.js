import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default [
  { ignores: ['dist', 'node_modules'] },
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } }
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh
    },
    rules: {
      ...js.configs.recommended.rules,
      // Aturan klasik hooks saja; aturan React Compiler (v7) sengaja tidak diaktifkan
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // Komponen yang hanya dipakai di JSX (<Foo />) tidak dihitung "used" oleh ESLint core
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]', ignoreRestSiblings: true }]
    }
  },
  {
    // File konfigurasi & tes berjalan di Node, bukan browser
    files: ['vite.config.js', 'eslint.config.js', 'tests/**/*.js'],
    languageOptions: { globals: { ...globals.node } }
  }
];
