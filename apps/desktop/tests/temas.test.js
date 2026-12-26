// Contraste das cores de cada tema: todo par de texto e fundo que o hub usa precisa ler bem (WCAG 2.1:
// 4,5 para texto normal, 3 para título grande, 7 para o visor), e as camadas precisam se separar umas das
// outras (painel do fundo, botão do painel, texto principal do secundário).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lum = (hex) => {
  const h = hex.replace('#', '');
  const v = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const vars = (bloco) => Object.fromEntries([...bloco.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((m) => [m[1], m[2].toLowerCase()]));
const estilo = readFileSync(new URL('../app/janela/estilo.css', import.meta.url), 'utf8');
const tema = readFileSync(new URL('../app/janela/tema-pokeidle.css', import.meta.url), 'utf8');
const classicoRoot = vars(estilo.match(/:root\s*{([^}]*)}/)[1]);
const pokeidleRoot = vars(tema.match(/^:root\s*{([^}]*)}/m)[1]);
const blocos = Object.fromEntries([...tema.matchAll(/:root\[data-tema="([\w-]+)"\]\s*{([^}]*)}/g)].map((m) => [m[1], vars(m[2])]));

export const TEMAS = {
  pokeidle: { ...classicoRoot, ...pokeidleRoot },
  // o Clássico também tem bloco no tema (a moldura com as cores de sempre)
  ...Object.fromEntries(Object.entries(blocos).map(([n, b]) => [n, { ...classicoRoot, ...pokeidleRoot, ...b }])),
};

// [texto, fundo, mínimo, onde aparece]
const PARES = [
  ['texto', 'chao', 4.5, 'texto direto no fundo da janela'],
  ['texto-suave', 'chao', 4.5, 'rótulos direto no fundo da janela'],
  ['texto', 'aparelho', 4.5, 'texto no aparelho e no título das janelas'],
  ['texto', 'madeira-esc', 4.5, 'abas e rodapé'],
  ['texto', 'madeira-linha', 4.5, 'teclas'],
  ['texto-suave', 'quadro', 4.5, 'rótulos nos quadros'],
  ['ouro', 'aparelho', 3, 'marca no alto'],
  ['vermelho-texto', 'madeira-linha', 4.5, 'Parar tudo'],
  ['texto', 'petroleo-fundo', 4.5, 'texto nas colunas e janelas'],
  ['texto-suave', 'petroleo-fundo', 4.5, 'rótulos e notas nas janelas'],
  ['texto', 'petroleo', 4.5, 'texto no aparelho, nos cabeçalhos e nos cartões'],
  ['texto-suave', 'petroleo', 4.5, 'rótulos no aparelho e nos cartões ("online", "Poções")'],
  ['texto', 'petroleo-claro', 4.5, 'botões, campos e chips'],
  ['texto-suave', 'petroleo-claro', 4.5, 'abas não escolhidas e texto apagado nos botões'],
  ['tinta', 'lcd', 7, 'o visor do jogo'],
  ['tinta-suave', 'lcd', 4.5, 'rótulos do visor e do resumo do Onde caçar'],
  ['ganho-lcd', 'lcd', 4.5, '"+19% que a de agora" no resumo'],
  ['ambar', 'petroleo-fundo', 4.5, 'destaques e links em dourado'],
  ['ambar', 'petroleo', 3, 'destaque em cima do painel claro'],
  ['ouro', 'petroleo-fundo', 4.5, 'valores em ouro'],
  ['dado-2', 'petroleo-fundo', 3, 'barras e linhas dos gráficos'],
  ['sobre-ambar', 'ambar', 4.5, 'botão "Onde caçar?" e "Resgatar"'],
  ['verde', 'petroleo-fundo', 4.5, '"seguro" e valores bons'],
  ['verde', 'petroleo-claro', 4.5, 'selos verdes nos cartões'],
  ['texto-suave', 'video', 4.5, 'texto nas telinhas das lives'],
];
const PARES_ERRO = [['vermelho-texto', 'petroleo-fundo', 4.5, 'risco alto e erros'], ['vermelho-texto', 'petroleo-claro', 4.5, 'botão Parar tudo']];
// Camadas que precisam se separar à vista (não é texto: basta não se confundirem).
const CAMADAS = [
  ['petroleo', 'petroleo-fundo', 1.3, 'o painel se separa do fundo'],
  ['petroleo-claro', 'petroleo', 1.15, 'os botões se separam do painel'],
  ['texto', 'texto-suave', 1.15, 'texto principal e secundário se distinguem'],
  ['petroleo-fundo', 'chao', 1.04, 'o painel se separa do chão'],
  ['lcd', 'aparelho', 1.3, 'o visor se destaca do aparelho'],
];

for (const [nome, t] of Object.entries(TEMAS)) {
  test(`Tema ${nome}: texto legível em todo fundo`, () => {
    const pares = [...PARES, ...PARES_ERRO];
    const ruins = pares.map(([a, b, min, onde]) => ({ a, b, min, onde, c: contraste(t[a], t[b]) })).filter((x) => x.c < x.min);
    assert.deepEqual(ruins.map((x) => `${x.a} sobre ${x.b} = ${x.c.toFixed(2)} (mín ${x.min}): ${x.onde}`), []);
  });
  test(`Tema ${nome}: camadas que se separam`, () => {
    const ruins = CAMADAS.map(([a, b, min, onde]) => ({ a, b, min, onde, c: contraste(t[a], t[b]) })).filter((x) => x.c < x.min);
    assert.deepEqual(ruins.map((x) => `${x.a} x ${x.b} = ${x.c.toFixed(2)} (mín ${x.min}): ${x.onde}`), []);
  });
}

test('Temas: todos declaram os mesmos papéis de cor, com xadrez no fundo', () => {
  for (const [nome, t] of Object.entries(TEMAS)) {
    assert.ok(contraste(t['xadrez-a'], t['xadrez-b']) >= 1.15, `${nome}: o xadrez não aparece`);
    for (const k of ['chao', 'petroleo-fundo', 'petroleo', 'petroleo-claro', 'linha', 'aparelho', 'ambar', 'sobre-ambar', 'ouro', 'dado-2', 'verde', 'vermelho', 'lcd', 'tinta', 'quadro', 'xadrez-a', 'xadrez-b']) assert.ok(t[k], `${nome}: falta --${k}`);
  }
  for (const css of [tema, estilo]) assert.doesNotMatch(css, /--primario-[ab]|sobre-primario/);
});

test('Temas: são 9 (Selva e Savana na 1.7), com o Clássico primeiro na tela de preferências', () => {
  assert.deepEqual(Object.keys(TEMAS).sort(), ['atual', 'campeonato', 'mistica', 'pokebola', 'pokeidle', 'pokeidle-escuro', 'rotom-neon', 'savana', 'selva']);
  const html = readFileSync(new URL('../app/janela/index.html', import.meta.url), 'utf8');
  const ordem = [...html.matchAll(/data-tema="([\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ordem, ['atual', 'pokeidle', 'pokeidle-escuro', 'campeonato', 'mistica', 'pokebola', 'rotom-neon', 'selva', 'savana']);
});

test('Tema novo não muda o tema de quem já escolheu e o padrão continua PokeIdle', () => {
  const src = readFileSync(new URL('../src/avisos.js', import.meta.url), 'utf8');
  assert.match(src, /'savana'\]\.includes\(p\.tema\) \? p\.tema : 'pokeidle'/);
});
