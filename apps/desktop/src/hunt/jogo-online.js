// Os dados do jogo no PC: ficam em dados/jogo-cache/ (dados-do-jogo.js cuida do resto).
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as comum from './dados-do-jogo.js';
import { novoMotor } from './motor-js.js';

export const { MODULOS } = comum;

// Chave "jogo/shared/x.mjs" → arquivo na pasta. Só letras, números, - _ . entre as barras; nada de "..".
const CHAVE = /^[\w.-]+(\/[\w.-]+)*$/;
export function armazemDaPasta(pasta) {
  const onde = (chave) => {
    if (!CHAVE.test(chave) || chave.split('/').some((p) => p === '..' || p === '.')) throw new Error(`chave inválida: ${chave}`);
    return join(pasta, ...chave.split('/'));
  };
  return {
    async ler(chave) {
      const arquivo = onde(chave);
      try { return { texto: readFileSync(arquivo, 'utf8'), em: statSync(arquivo).mtimeMs }; } catch { return null; }
    },
    async gravar(chave, texto) {
      const arquivo = onde(chave);
      mkdirSync(dirname(arquivo), { recursive: true });
      writeFileSync(arquivo, String(texto));
    },
  };
}

export async function carregarJogo({ pasta, ...o }) {
  const jogo = await comum.carregarJogo({ armazem: armazemDaPasta(pasta), novoMotor, ...o });
  // Até a 1.3.1 a cópia ficava nestas pastas, com os caminhos trocados: não serve mais. As imagens (img/) ficam.
  if (!jogo.faltando.length) for (const velha of ['shared', 'raiz', 'assets']) { try { rmSync(join(pasta, velha), { recursive: true, force: true }); } catch { /* em uso */ } }
  return jogo;
}
export const carregarTabelaDeMapas = ({ pasta, ...o }) => comum.carregarTabelaDeMapas({ armazem: armazemDaPasta(pasta), ...o });
