// Monta a pasta www/ que vai dentro do app: as telas (web/), o núcleo (nucleo/) e a ponte do Android
// (adaptadores/android/), sem empacotador.
// A WebView do Android roda módulos ES direto, do mesmo jeito que o Node.

import { cpSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const www = join(raiz, 'www');
rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
cpSync(join(raiz, 'web'), www, { recursive: true });
cpSync(join(raiz, 'nucleo'), join(www, 'nucleo'), { recursive: true });
cpSync(join(raiz, 'adaptadores', 'android'), join(www, 'adaptadores', 'android'), { recursive: true });

// O motor do cercado (QuickJS, licença MIT): a WebView não acha pacotes pelo nome, então os arquivos vão para
// www/vendor/quickjs/ e os nomes viram caminhos.
const PACOTES = { 'quickjs-emscripten-core': 'core', '@jitl/quickjs-ffi-types': 'ffi-types', '@jitl/quickjs-singlefile-mjs-release-sync': 'motor' };
const vendor = join(www, 'vendor', 'quickjs');
const trocar = (texto, base) => texto.replace(/(\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"']+)\2/g, (tudo, antes, aspas, nome) => (PACOTES[nome] ? `${antes}${aspas}${base}${PACOTES[nome]}/index.mjs${aspas}` : tudo));
for (const [pacote, pasta] of Object.entries(PACOTES)) {
  const de = join(raiz, 'node_modules', pacote);
  mkdirSync(join(vendor, pasta), { recursive: true });
  for (const arquivo of readdirSync(join(de, 'dist')).filter((n) => n.endsWith('.mjs'))) {
    writeFileSync(join(vendor, pasta, arquivo), trocar(readFileSync(join(de, 'dist', arquivo), 'utf8'), '../').replace(/\n?\/\/# sourceMappingURL=.*$/m, ''));
  }
  cpSync(join(de, 'LICENSE'), join(vendor, pasta, 'LICENSE'));
}
const motorJs = join(www, 'nucleo', 'hunt', 'motor-js.js');
writeFileSync(motorJs, trocar(readFileSync(motorJs, 'utf8'), '../../vendor/quickjs/'));

const versao = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8')).version;
writeFileSync(join(www, 'versao.js'), `export const VERSAO = '${versao}';\n`);
console.log(`www/ montada (versão ${versao})`);
