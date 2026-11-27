import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Tool workspaces deliberately use native <img> for client-side blob: URLs and pixel sampling.
      '@next/next/no-img-element': 'off',
      // Full-document <a href> navigation is intentionally required to isolate /tools/* documents
      // from public editorial pages and prevent client-side script carryover.
      '@next/next/no-html-link-for-pages': 'off',
    },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'dist/**',
    'public/wasm/**',
    '.playwright-cli/**',
    'next-env.d.ts',
  ]),
]);

export default eslintConfig;
