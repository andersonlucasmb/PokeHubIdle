#!/usr/bin/env node
// Publica uma versão a partir deste repositório: envia a main e a tag <app>-vX.Y.Z, e o workflow de versão monta os
// arquivos e cria a Release. Sem --enviar, só mostra o que faria. Nunca usa --force.
//   node tools/publicar.mjs desktop            -> só mostra
//   node tools/publicar.mjs mobile --enviar    -> envia
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { notas, versaoDe } from './notas-da-versao.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const [app, ...opcoes] = process.argv.slice(2);
if (!['desktop', 'mobile'].includes(app)) { console.error('Uso: node tools/publicar.mjs <desktop|mobile> [--enviar]'); process.exit(2); }

// Argumentos sempre em lista (sem shell): nada do package.json ou do ambiente vira comando.
function git(...args) {
  const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} falhou:\n${(r.stderr || r.stdout).trim()}`);
  return r.stdout.trim();
}
const tenta = (...args) => { try { return git(...args); } catch { return null; } };

try {
  if (git('status', '--porcelain')) throw new Error('Há alterações sem commit. Faça o commit antes de publicar.');
  if (git('branch', '--show-current') !== 'main') throw new Error('Publique a partir da main.');
  const tag = `${app}-v${versaoDe(app)}`;
  await notas(app, tag); // confere a versão e as Novidades
  const url = tenta('remote', 'get-url', 'origin');
  if (!url) throw new Error('Falta o remoto origin (o repositório único no GitHub).');
  const sha = git('rev-parse', 'HEAD');
  const existente = tenta('rev-parse', '-q', '--verify', `refs/tags/${tag}^{commit}`);
  if (existente && existente !== sha) throw new Error(`A tag ${tag} já existe em outro commit (${existente.slice(0, 8)}). Suba a versão no package.json.`);
  console.log(`Destino: ${url}\nVai enviar: ${sha.slice(0, 8)} -> main e a tag ${tag} (dispara o workflow de versão).`);
  if (!opcoes.includes('--enviar')) { console.log('\nNada foi enviado. Para enviar, repita com --enviar.'); process.exit(0); }
  if (!existente) git('tag', tag);
  // A main primeiro: o workflow confere que a tag está nela.
  git('push', 'origin', 'main');
  git('push', 'origin', `refs/tags/${tag}`);
  console.log('Enviado. Acompanhe na aba Actions; a versão aparece em Releases.');
} catch (erro) {
  console.error(`Não publicado: ${erro.message}`);
  process.exit(1);
}
