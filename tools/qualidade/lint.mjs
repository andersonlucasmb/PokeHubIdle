// Roda o ESLint a partir da raiz do monorepo (os arquivos das aplicações ficam fora desta pasta).
import { ESLint } from 'eslint';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = join(aqui, '..', '..');
const alvos = ['apps/desktop/src', 'apps/desktop/app', 'apps/desktop/tests', 'apps/mobile/nucleo', 'apps/mobile/web',
  'apps/mobile/adaptadores', 'apps/mobile/tests', 'apps/mobile/ferramentas', 'tools'];
const eslint = new ESLint({ cwd: raiz, overrideConfigFile: join(aqui, 'eslint.config.mjs') });
const resultados = await eslint.lintFiles(alvos);
const formato = await eslint.loadFormatter('stylish');
const texto = await formato.format(resultados);
if (texto) console.log(texto);
const erros = resultados.reduce((t, r) => t + r.errorCount, 0);
const avisos = resultados.reduce((t, r) => t + r.warningCount, 0);
console.log(`Lint: ${resultados.length} arquivos, ${erros} erros, ${avisos} avisos.`);
process.exit(erros ? 1 : 0);
