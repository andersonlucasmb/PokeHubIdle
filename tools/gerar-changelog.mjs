#!/usr/bin/env node
// Monta o CHANGELOG.md a partir das Novidades que os próprios apps mostram, para o texto existir num lugar só:
//   apps/desktop/src/novidades.js e apps/mobile/nucleo/app/versoes.js
//   node tools/gerar-changelog.mjs             -> grava CHANGELOG.md
//   node tools/gerar-changelog.mjs --conferir  -> falha se o arquivo estiver desatualizado
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { NOVIDADES } from '../apps/desktop/src/novidades.js';
import { NOVIDADES_APP } from '../apps/mobile/nucleo/app/versoes.js';

const ARQUIVO = new URL('../CHANGELOG.md', import.meta.url);
const RELEASES = 'https://github.com/andersonlucasmb/pokehubidle/releases';
// As versões anteriores a estas não têm página de download neste repositório.
const PRIMEIRA = { desktop: '1.3.2', mobile: '2.2.2' };

const dia = (d) => (d ? d.split('-').reverse().join('/') : null);
const numero = (v) => v.split('.').reduce((s, n) => s * 1000 + Number(n), 0);

// Versões mais antigas que estas ficam recolhidas, para o começo da página mostrar o que importa hoje.
const RECOLHER_ANTES_DE = { desktop: '1.2.0', mobile: '2.0.0' };

// "Votos: a página abre..." vira "**Votos:** a página abre...": dá para achar o assunto passando o olho.
const item = (t) => `- ${t.replace(/^([^:.]{2,45}):(?= )/, '**$1:**')}`;

function secao(app, titulo, lista) {
  const cabeca = (v) => (numero(v) >= numero(PRIMEIRA[app]) ? `[${v}](${RELEASES}/tag/${app}-v${v})` : v);
  const texto = (n) => [`### ${cabeca(n.versao)}${n.data ? ` · ${dia(n.data)}` : ''}`, '', ...n.itens.map(item), ''];
  const antiga = (n) => numero(n.versao) < numero(RECOLHER_ANTES_DE[app]);
  return [
    `## ${titulo}`, '', ...lista.filter((n) => !antiga(n)).flatMap(texto),
    '<details>', '<summary>Versões anteriores</summary>', '', ...lista.filter(antiga).flatMap(texto), '</details>', '',
  ];
}

export function changelog() {
  return [
    '# O que mudou em cada versão', '',
    'O PokeHubIdle tem dois apps, cada um com a sua numeração:', '',
    `- [**PC** (Windows e Linux)](#pc): versão atual **${NOVIDADES[0].versao}**`,
    `- [**Celular** (Android)](#celular): versão atual **${NOVIDADES_APP[0].versao}**`, '',
    `Para baixar, veja a página de [versões](${RELEASES}). O mesmo texto aparece dentro dos apps, em **Novidades**.`, '',
    ...secao('desktop', 'PC', NOVIDADES),
    ...secao('mobile', 'Celular', NOVIDADES_APP),
  ].join('\n').trimEnd() + '\n';
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const novo = changelog();
  if (process.argv.includes('--conferir')) {
    let atual = '';
    try { atual = readFileSync(ARQUIVO, 'utf8').replace(/\r\n/g, '\n'); } catch { /* ainda não existe */ }
    if (atual !== novo) { console.error('CHANGELOG.md desatualizado. Rode: npm run changelog'); process.exit(1); }
    console.log('CHANGELOG.md em dia.');
  } else { writeFileSync(ARQUIVO, novo); console.log('CHANGELOG.md gravado.'); }
}
