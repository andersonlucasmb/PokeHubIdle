#!/usr/bin/env node
// Confere que o núcleo compartilhado está igual nas duas aplicações.
// Desktop (apps/desktop/src, Electron/Node) e Mobile (apps/mobile/nucleo, Capacitor/WebView) usam cópias dos
// mesmos módulos de JavaScript puro. A lista fica em shared/specifications/nucleo-compartilhado.json; este script
// compara os bytes de cada par e sai com código 1 se algum divergir ou faltar.
// Uso: node tools/verificar-nucleo.mjs [--json]
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const lista = JSON.parse(readFileSync(join(raiz, 'shared/specifications/nucleo-compartilhado.json'), 'utf8'));
const hash = (txt) => createHash('sha256').update(txt).digest('hex').slice(0, 12);
const ler = (rel, pularLinhas = 0) => readFileSync(join(raiz, rel), 'utf8').split('\n').slice(pularLinhas).join('\n');

const resultado = [];
for (const par of lista.pares) {
  const faltando = [par.desktop, par.mobile].filter((p) => !existsSync(join(raiz, p)));
  if (faltando.length) { resultado.push({ ...par, estado: 'faltando', faltando }); continue; }
  const d = hash(ler(par.desktop, par.pularLinhasDesktop ?? 0));
  const m = hash(ler(par.mobile, par.pularLinhasMobile ?? 0));
  resultado.push({ ...par, estado: d === m ? 'igual' : 'diferente', desktopHash: d, mobileHash: m });
}
const ruins = resultado.filter((r) => r.estado !== 'igual');
if (process.argv.includes('--json')) console.log(JSON.stringify({ total: resultado.length, divergentes: ruins.length, resultado }, null, 2));
else {
  console.log(`Núcleo compartilhado: ${resultado.length - ruins.length}/${resultado.length} iguais.`);
  for (const r of ruins) console.log(`  ${r.estado.toUpperCase()}: ${r.desktop}  <->  ${r.mobile}${r.faltando ? ` (falta ${r.faltando.join(', ')})` : ''}`);
}
process.exit(ruins.length ? 1 : 0);
