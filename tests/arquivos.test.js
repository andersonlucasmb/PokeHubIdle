import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { escreverSeguro } from '../src/arquivos.js';

test('gravação segura: troca o arquivo inteiro e não deixa o .tmp para trás', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'hub-arq-'));
  const arq = join(pasta, 'livro-caixa.json');
  writeFileSync(arq, '{"antigo":true}');
  escreverSeguro(arq, JSON.stringify({ novo: 1 }));
  assert.deepEqual(JSON.parse(readFileSync(arq, 'utf8')), { novo: 1 });
  assert.equal(existsSync(`${arq}.tmp`), false);
  // Arquivo que ainda não existia.
  const outro = join(pasta, 'galeria.json');
  escreverSeguro(outro, '[]');
  assert.equal(readFileSync(outro, 'utf8'), '[]');
});
