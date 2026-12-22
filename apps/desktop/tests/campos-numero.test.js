// Campo de ouro, gemas ou quantidade não pode ser type="number": ele come um ponto de "1.000.000" e o valor vira 1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ler = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const tela = ler('../app/janela/tela.js');
const html = ler('../app/janela/index.html');

test('só nível, dias, horas, nota e porcentagem usam type="number"', () => {
  const ids = [...(tela + html).matchAll(/<input[^>]*type="number"[^>]*>/g)].map((m) => /id="([\w-]+)"/.exec(m[0])?.[1] ?? m[0]);
  const livres = /^(plano-treinador|plano-pokemon|plano-boost|ausencia-horas|sim-dias|ca-nota)$/;
  assert.deepEqual(ids.filter((id) => !livres.test(id)), []);
});

test('limites do Reabastecer: o que não dá para ler mantém o salvo, sem virar 0', () => {
  assert.match(tela, /const lerCampo = \(el, anterior\) => window\.lerInteiroDigitado\(el\?\.value\) \?\? anterior;/);
  assert.match(tela, /ouroMaxPorDia: lerCampo\(\$\('reab-max'\), area\.limites\.ouroMaxPorDia\)/);
  assert.match(tela, /reservaOuro: lerCampo\(\$\('reab-reserva'\), area\.limites\.reservaOuro\)/);
  // O evento do clique não pode chegar como lista de regras: o hub trocaria as suas pelas de fábrica.
  assert.doesNotMatch(tela, /addEventListener\('click', salvarReab\)/);
  assert.match(ler('../app/principal.js'), /regras: Array\.isArray\(config\?\.regras\) \? config\.regras : reab\.config\.regras/);
  assert.doesNotMatch(tela, /Number\(\$\('(reab-max|reab-reserva|plano-ouro|compra-qtd|loja-qtd)'\)/);
});
