// Lint de erros reais (variável indefinida, chave repetida, código inalcançável...) para Desktop e Mobile.
// Sem regras de estilo. As duas aplicações não têm dependência de lint: ele mora aqui, em tools/qualidade.
import globals from 'globals';

const erros = {
  'no-undef': 'error', 'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }], 'no-unreachable': 'error',
  'no-dupe-keys': 'error', 'no-dupe-else-if': 'error', 'no-duplicate-case': 'error', 'no-self-assign': 'error',
  'no-self-compare': 'error', 'no-constant-condition': ['error', { checkLoops: false }], 'use-isnan': 'error',
  'valid-typeof': 'error', 'no-unsafe-negation': 'error', 'no-cond-assign': 'error', 'no-fallthrough': 'error',
  'no-redeclare': 'error', 'no-shadow-restricted-names': 'error', 'no-loss-of-precision': 'error',
  'no-unsafe-optional-chaining': 'error', 'no-useless-backreference': 'error', 'require-yield': 'error',
  'no-import-assign': 'error', 'no-const-assign': 'error', 'no-eval': 'error', 'no-implied-eval': 'error', 'no-new-func': 'error',
};
export default [
  { ignores: ['**/node_modules/**', '**/www/**', '**/android/**', '**/dist/**'] },
  { files: ['**/*.js', '**/*.mjs'], languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.node } }, rules: erros },
  // Desktop: a janela do Electron roda scripts clássicos no navegador.
  { files: ['apps/desktop/app/janela/**/*.js'], languageOptions: { sourceType: 'script', globals: { ...globals.browser } } },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } }, rules: erros },
];
