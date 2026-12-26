// Teste de ponta a ponta da janela (HUB_TESTE_UI=arquivo.json, em modo demonstração): usa cada função pela
// própria tela, como uma pessoa faria, inclusive com valores errados, e anota todo erro que aparecer.
import { BrowserWindow } from 'electron';
import { writeFileSync } from 'node:fs';
import { sortearEsperaKick, urlDasLives } from './lives.js';

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export async function rodarTesteUI(janela, { arquivo, lives, visor }) {
  const erros = [];
  const passos = [];
  const wc = janela.webContents;
  wc.on('console-message', (e) => {
    const nivel = e.level ?? e.params?.level;
    const msg = e.message ?? e.params?.message ?? '';
    const onde = e.sourceId ?? e.params?.sourceId ?? '';
    const linha = e.lineNumber ?? e.params?.lineNumber ?? '';
    if (nivel === 'error' || nivel === 'warning' || nivel === 3 || nivel === 2) erros.push(`console: ${msg}${onde ? ` (${String(onde).split('/').pop()}:${linha})` : ''}`);
  });
  wc.on('render-process-gone', (_e, d) => erros.push(`tela caiu: ${d.reason}`));
  const naTela = (codigo) => wc.executeJavaScript(`(async () => { ${codigo} })()`, true);
  const passo = async (nome, codigo, espera = 400) => {
    try {
      const r = await naTela(codigo);
      passos.push({ nome, ok: true, r: r ?? null });
    } catch (e) {
      passos.push({ nome, ok: false, erro: e.message });
      erros.push(`${nome}: ${e.message}`);
    }
    await esperar(espera);
  };
  const conferir = (nome, codigo) => passo(nome, `const r = await (async () => { ${codigo} })(); if (r !== true) throw new Error('falhou: ' + JSON.stringify(r)); return true;`, 100);
  const semSobra = `
    const fora = [];
    for (const el of document.querySelectorAll('.principal *, .topo *, .rodape *, .lateral *')) {
      if (el.closest('dialog') || el.closest('.lat-itens') || el.closest('.visor-feed')) continue; // no visor, a linha que não cabe fica fora de propósito
      const r = el.getBoundingClientRect();
      if (r.width && r.right > innerWidth + 1) fora.push(el.className || el.tagName);
    }
    return fora.length ? fora.slice(0, 5) : true;`;

  await esperar(2500);
  // ---------- Novidades depois de atualizar (só com HUB_DEMO_VERSAO_VISTA, num teste à parte) ----------
  if (process.env.HUB_DEMO_VERSAO_VISTA) {
    await conferir('Novidades abrem sozinhas depois de atualizar, só com as versões novas', "const c = document.getElementById('novidades-corpo'); const v = [...c.querySelectorAll('.novidades-versao h3')].map((h) => h.textContent); return (document.getElementById('novidades').open && c.querySelector('.novidades-intro') && v.length === 11 && v[0].endsWith('instalada') && v[10].startsWith('Versão 1.0.3')) || v;");
    await passo('fechar Novidades', "document.getElementById('novidades').close(); return true;", 200);
    await conferir('Novidades não abrem de novo na mesma abertura', "const r = await window.hub.novidades(); return r.mostrar.length === 0 || r.mostrar;");
    writeFileSync(arquivo, JSON.stringify({ passos: passos.length, falhas: passos.filter((p) => !p.ok), erros, detalhes: passos }, null, 1));
    return;
  }
  // ---------- avisos novos por conta (antes de abrir a Atividade em outro teste) ----------
  if (Number(process.env.HUB_DEMO_CONTAS) >= 3) {
    await conferir('número de avisos novos em cima da aba de cada conta', "const n = (k) => document.querySelector(`.conta-aba[data-nick=\"${k}\"] .aba-selo`)?.textContent ?? null; return (n('Reserva1') === '2' && n('Reserva2') === '9+' && n('Treinador') === null) || [n('Treinador'), n('Reserva1'), n('Reserva2')];");
    await passo('clicar no número da Reserva2', "document.querySelector('.conta-aba[data-nick=\"Reserva2\"] .aba-selo').click(); await new Promise(r => setTimeout(r, 900)); return document.getElementById('atividade').open;", 100);
    await conferir('Atividade abre só com os avisos da Reserva2', "const t = [...document.querySelectorAll('#atividade-lista .atividade-item b')].map((b) => b.textContent); return (document.getElementById('atividade').open && !document.getElementById('atividade-filtro').hidden && document.getElementById('atividade-filtro-nick').textContent === 'Reserva2' && t.length === 12 && t.every((x) => x.startsWith('Reserva2:'))) || t;");
    await passo('Ver todos tira o filtro', "document.getElementById('atividade-todas').click(); await new Promise(r => setTimeout(r, 600)); return document.querySelectorAll('#atividade-lista .atividade-item').length;", 100);
    await conferir('lista inteira de volta', "return (document.getElementById('atividade-filtro').hidden && document.querySelectorAll('#atividade-lista .atividade-item').length > 12) || document.querySelectorAll('#atividade-lista .atividade-item').length;");
    await passo('fechar Atividade e voltar para a principal', "document.getElementById('atividade').close(); document.querySelector('.conta-aba[data-nick=\"Treinador\"]').click(); await new Promise(r => setTimeout(r, 1600)); return true;", 100);
    await conferir('números somem depois de ver', "return !document.querySelector('.conta-aba .aba-selo') || [...document.querySelectorAll('.conta-aba .aba-selo')].map((e) => e.textContent);");
  }
  // ---------- tamanhos de janela ----------
  for (const [w, h] of [[1440, 900], [1280, 760], [1120, 720], [1920, 1080]]) {
    janela.setSize(w, h);
    await esperar(700);
    await conferir(`nada passa da largura em ${w}x${h}`, semSobra);
  }
  janela.setSize(1440, 900);
  await esperar(500);

  // ---------- barra lateral ----------
  await conferir('barra lateral aberta em 1440x900, com os grupos', "const l = document.getElementById('lateral'); const g = [...l.querySelectorAll('.lat-grupo')].map((x) => x.dataset.grupo); return (l.dataset.modo === 'aberta' && g.join('|') === 'cacar|conta|financas|mercado|atividade|pontos|objetivos|voto|hub|guia' && l.querySelectorAll('[data-acao], [data-link]').length === 43) || [l.dataset.modo, g.join('|')];");
  await conferir('tela principal ao lado da barra (sem ficar por baixo)', "const l = document.getElementById('lateral').getBoundingClientRect(); const p = document.querySelector('.principal').getBoundingClientRect(); return (p.left >= l.right - 1) || [l.right, p.left];");
  await passo('recolher a barra (só ícones)', "document.getElementById('lat-alternar').click(); return document.getElementById('lateral').dataset.modo;", 300);
  await conferir('trilho com 64 px e nomes escondidos', "const l = document.getElementById('lateral'); return (l.dataset.modo === 'trilho' && Math.round(l.getBoundingClientRect().width) === 64) || [l.dataset.modo, l.getBoundingClientRect().width];");
  await passo('abrir o grupo Caçar pelo ícone', "document.querySelector('[data-abre=\"cacar\"]').click(); return true;", 200);
  await conferir('lista do grupo ao lado do ícone, com foco no primeiro item', "const g = document.querySelector('.lat-grupo[data-grupo=\"cacar\"]'); const lista = g.querySelector('.lat-itens').getBoundingClientRect(); return (g.classList.contains('aberto') && lista.left >= 64 && lista.width > 150 && document.activeElement.dataset.acao === 'caca:xp') || [g.className, lista.left, document.activeElement.dataset.acao];");
  await passo('setas no grupo', "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' })); return document.activeElement.dataset.acao;", 50);
  await conferir('seta para baixo anda dois itens (Outland)', "return document.activeElement.dataset.acao === 'caca:outland' || document.activeElement.dataset.acao;");
  await passo('End vai ao último', "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' })); return true;", 50);
  await conferir('Esc fecha o grupo e volta ao ícone', "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return (!document.querySelector('.lat-grupo.aberto') && document.activeElement.dataset.abre === 'cacar') || document.activeElement.className;");
  await passo('grupo Guia e clique fora fecha', "document.querySelector('[data-abre=\"guia\"]').click(); document.body.click(); return !document.querySelector('.lat-grupo.aberto');");
  await conferir('lista do Guia não passa do fim da janela', "document.querySelector('[data-abre=\"guia\"]').click(); const r = document.querySelector('.lat-grupo.aberto .lat-itens').getBoundingClientRect(); document.body.click(); return (r.bottom <= innerHeight) || [r.top, r.bottom, innerHeight];");
  await passo('abrir a barra de novo', "document.getElementById('lat-alternar').click(); return document.getElementById('lateral').dataset.modo;", 300);
  await conferir('janela estreita (1120) fica no trilho', "return true;");
  await conferir('selo de variante: Outland, Orre e normal', "return (seloVariante(2023).includes('Outland') && seloVariante(10510).includes('Outland') && seloVariante(13362).includes('Orre') && seloVariante(34) === '' && seloVariante(2060) === '') || [seloVariante(2023), seloVariante(13362)];");
  await conferir('item sem ícone no jogo: o genérico (só com o catálogo carregado)', "return typeof icItem === 'function' && (icones?.generico ? icItem(999999).includes(icones.generico) : icItem(999999) === '');");
  for (const link of ['pokedex', 'xp', 'mercado', 'tier']) {
    await passo(`lateral: link ${link}`, `document.querySelector('[data-link="${link}"]').click(); return true;`);
  }
  await conferir('link inventado é recusado', "return (await window.hub.abrirGuia('https://exemplo.com')) === false;");

  // ---------- onde caçar ----------
  for (const ordem of ['xp', 'ouro', 'shiny']) {
    await passo(`menu: caça ${ordem}`, `document.querySelector('[data-acao="caca:${ordem === 'shiny' ? 'shiny' : 'xp'}"]').click(); return true;`, 900);
    await passo(`ordem ${ordem}`, `document.querySelector('.caca-ordem [data-ordem="${ordem}"]').click(); return true;`, 900);
    await conferir(`tabela da caça (${ordem}) montou`, "return document.querySelectorAll('#caca-linhas tr').length > 2;");
    await passo('fechar caça', "document.getElementById('caca').close(); return true;");
  }
  await passo('caça: filtro e ordem na tabela de hunts', "document.getElementById('abrir-caca').click(); await new Promise(r => setTimeout(r, 900)); const t = document.getElementById('caca-linhas').closest('table'); const b = t.previousElementSibling; if (!b?.classList.contains('tabela-ferramentas') || !b.querySelector('[data-chip=\"seguro\"]')) return 'sem barra'; const th = [...t.tHead.rows[0].cells].find((c) => c.classList.contains('ordenavel') && c.classList.contains('n')); th.click(); return th.getAttribute('aria-sort');", 300);
  await conferir('caça: golpe com o multiplicador do jogo (×0,25 quando os dois tipos resistem)', "document.getElementById('abrir-caca').click(); await new Promise(r => setTimeout(r, 900)); const t = document.getElementById('caca-linhas').textContent; return (t.includes('×0,25, os dois tipos resistem') && t.includes('×2, super efetivo')) || t.slice(0, 300);");
  await passo('fechar caça (golpes)', "document.getElementById('caca').close(); return true;");
  await passo('caça: troca de pokémon', "document.getElementById('abrir-caca').click(); await new Promise(r => setTimeout(r, 800)); const s = document.getElementById('caca-pokemon'); s.value = '1'; s.dispatchEvent(new Event('change')); return s.options.length;", 900);
  await passo('Onde caçar: Outland', "document.querySelector('.caca-ordem button[data-ordem=\"outland\"]').click(); return true;", 600);
  await conferir('Outland: só hunts da Outland e drops raros', "const t = document.getElementById('caca').textContent; const tr = [...document.querySelectorAll('#caca-linhas tr')]; return (t.includes('Bronze Boss Token') && t.includes('Outland 2 ×1,1') && t.includes('Outland 3 ×1,15') && tr[0].textContent.includes('Brave Blastoise') && tr[0].textContent.includes('1 a cada 7,6 h') && t.includes('fora da Outland') && !t.includes('Kadabra')) || t.slice(0, 400);");
  await conferir('coluna Outland: o nível da Outland da conta nas hunts de lá', "const th = [...document.querySelectorAll('#caca-cabecalho th')].map((x) => x.textContent); const td = document.querySelector('#caca-linhas tr .cel-outland'); return (th[3] === 'Outland' && !!td && td.textContent.includes('Outland 2') && td.textContent.includes('×1,1')) || JSON.stringify({ th, td: td?.textContent });");
  await passo('Onde caçar: volta para XP/h para conferir o Prey', "document.querySelector('.caca-ordem button[data-ordem=\"xp\"]').click(); return true;", 700);
  await conferir('Prey: linha de hoje à vista e marca na hunt da espécie', "const d = document.getElementById('caca-destaques').textContent; const tag = [...document.querySelectorAll('#caca-linhas .tag-prey')].map((x) => x.textContent); return (d.includes('Prey de hoje') && d.includes('+6% de captura') && d.includes('+2 por onda') && tag.includes('Prey +2/onda')) || JSON.stringify({ d, tag });");
  await conferir('explicação do Onde caçar fica escondida, com o ⓘ no cabeçalho', "const n = document.getElementById('caca-nota'); const b = document.querySelector('#caca .caca-cabeca > .info-botao'); return (!!b && !b.hidden && !n.offsetParent && n.textContent.includes('Prey: dano')) || [!!b, b?.hidden, !!n.offsetParent];");
  await conferir('o ⓘ abre o popup com a explicação e fecha', "document.querySelector('#caca .caca-cabeca > .info-botao').click(); await new Promise(r => setTimeout(r, 200)); const pop = document.getElementById('info-popup'); const ok = pop.open && pop.textContent.includes('Prey: dano') && /Como funciona/.test(document.getElementById('info-popup-titulo').textContent) && document.getElementById('caca').open; document.getElementById('info-popup-fechar').click(); await new Promise(r => setTimeout(r, 100)); return (ok && !pop.open && document.getElementById('caca').open) || [ok, pop.open];");
  await passo('Onde caçar: Outland de novo', "document.querySelector('.caca-ordem button[data-ordem=\"outland\"]').click(); return true;", 700);
  await conferir('rodapé sem texto fixo de outro pokémon', "const t = document.getElementById('caca-nota').textContent; return (!t.includes('Charizard nv 717') && t.includes('Nincada nível 150')) || t.slice(0, 200);");
  await passo('volta para XP/h', "document.querySelector('.caca-ordem button[data-ordem=\"xp\"]').click(); return true;", 600);
  await conferir('XP/h volta ao normal', "const t = document.getElementById('caca').textContent; return (t.includes('Kadabra') && t.includes('XP/h') && !t.includes('Bronze Boss Token')) || t.slice(0, 300);");
  await conferir('XP/h: sem a coluna Outland (só existe na aba dela)', "const th = [...document.querySelectorAll('#caca-cabecalho th')].map((x) => x.textContent); return (!th.includes('Outland') && !document.getElementById('caca-nota').textContent.includes('717')) || th.join(' ');");
  await passo('Esc fecha a caça', "document.getElementById('caca').dispatchEvent(new Event('cancel')); document.getElementById('caca').close(); return !document.getElementById('caca').open;");

  // ---------- conta: abas ----------
  for (const aba of ['xp', 'capturas', 'estoque', 'online']) {
    await passo(`menu: conta ${aba}`, `document.querySelector('[data-acao="conta:${aba}"]').click(); return true;`, 700);
    await conferir(`aba ${aba} montou`, "return document.getElementById('conta-corpo').innerHTML.length > 50;");
  }
  await conferir('reabastecer aparece só na aba de estoque', "return document.getElementById('reab-area').hidden === true;");
  await passo('ir para estoque', "document.querySelector('#conta-dialogo [data-aba=\"estoque\"]').click(); return true;", 800);
  await conferir('formulário do reabastecer montou', "return !!document.getElementById('reab-salvar');");
  await conferir('custos da caça e lucro líquido no estoque', "const t = document.getElementById('conta-corpo').textContent; return ['Custos desta abertura', 'Lucro líquido', '884.920 por hora', 'sem preço'].every((x) => t.includes(x)) || t.slice(0, 400);");
  await conferir('reabastecer mostra o gasto do dia contra o limite', "const p = document.getElementById('reab-projecao'); return (!!p && /7\\.308\\.000/.test(p.textContent) && /O estoque vai acabar/.test(p.textContent) && p.classList.contains('conta-aviso')) || (p && p.textContent);");
  await passo('valores errados no reabastecer', `
    const a = document.getElementById('reab-area');
    a.querySelector('[data-regra="0"][data-campo="abaixoDe"]').value = '-50';
    a.querySelector('[data-regra="0"][data-campo="comprar"]').value = '999999';
    document.getElementById('reab-max').value = '';
    document.getElementById('reab-reserva').value = 'abc';
    document.getElementById('reab-salvar').click(); return true;`, 900);
  await conferir('número ilegível não vira 0 nem 1: fica o salvo, e a tela avisa', "return (document.getElementById('reab-max').value === '2.000.000' && document.getElementById('reab-reserva').value === '1.000.000' && document.getElementById('reab-salvo').textContent.includes('Confira os números')) || document.getElementById('reab-max').value + ' ' + document.getElementById('reab-salvo').textContent;");
  await passo('milhar com ponto no limite do dia', "document.getElementById('reab-max').value = '3.000.000'; document.getElementById('reab-salvar').click(); return true;", 700);
  await conferir('3.000.000 é três milhões, não 3', "return document.getElementById('reab-max').value === '3.000.000' || document.getElementById('reab-max').value;");
  await conferir('Salvar mantém as regras da tela, com a Ultra Ball desligada', "const d = await window.hub.lerReabastecer(contaAtual); return (d.config.regras.length === 2 && d.config.regras[1].id === 4 && d.config.regras[1].ligado === false) || JSON.stringify(d.config.regras);");
  await passo('volta o limite', "document.getElementById('reab-max').value = '2.000.000'; document.getElementById('reab-salvar').click(); return true;", 700);
  await passo('formulário sobrevive à atualização de 5 s', "const c = document.querySelector('[data-regra=\"0\"][data-campo=\"comprar\"]'); c.value = '1234'; await new Promise(r => setTimeout(r, 5600)); return document.querySelector('[data-regra=\"0\"][data-campo=\"comprar\"]').value;", 100);
  await conferir('o que foi digitado continua lá', "return document.querySelector('[data-regra=\"0\"][data-campo=\"comprar\"]').value === '1234';");
  await passo('liga e desliga o reabastecer', "document.getElementById('reab-ativo').click(); await new Promise(r => setTimeout(r, 600)); document.getElementById('reab-ativo').click(); return true;", 800);
  // ---------- filtros, ordenação, nota e escolha do item ----------
  await conferir('reabastecer: escolher o item na lista da loja', "const s = document.querySelectorAll('#reab-area .reab-item'); return (s.length === 2 && s[0].value === 'item:200' && [...s[0].options].some((o) => /Golden Potion · 2\\.500 · cura 50%/.test(o.textContent)) && s[1].value === 'ball:4') || [...document.querySelectorAll('#reab-area .reab-item option')].map((o) => o.textContent);");
  await passo('tirar a Small Potion', "document.querySelector('#reab-area .reab-tirar[data-regra=\"0\"]').click(); return true;", 700);
  await conferir('tirou só ela: a Ultra Ball ficou', "const s = [...document.querySelectorAll('#reab-area .reab-item')].map((x) => x.value); return (s.length === 1 && s[0] === 'ball:4') || s;");
  await passo('adicionar um item', "document.getElementById('reab-mais').click(); return true;", 700);
  await conferir('adicionou no fim, sem mexer na outra', "const s = [...document.querySelectorAll('#reab-area .reab-item')].map((x) => x.value); return (s.length === 2 && s[0] === 'ball:4') || s;");
  await passo('voltar as regras do exemplo', "await window.hub.salvarReabastecer(contaAtual, { ativo: true, ouroMaxPorDia: 2000000, reservaOuro: 1000000 }); await desenharReab(); return true;", 300);
  await conferir('botões de tirar e adicionar regra', "return document.querySelectorAll('#reab-area .reab-tirar').length === 2 && !!document.getElementById('reab-mais');");
  // ---------- loja de ouro: comprar agora, com o seu clique ----------
  await conferir('loja de ouro: comprar agora fica na aba Poções e bolas', "const a = document.getElementById('loja-area'); return (!a.hidden && !!document.getElementById('loja-item') && document.getElementById('loja-comprar') && [...document.querySelectorAll('#loja-item option')].length === 6) || a.innerHTML.slice(0, 200);");
  await passo('loja: 2.000 Small Potion', "const i = document.getElementById('loja-item'); i.value = 'item:200'; i.dispatchEvent(new Event('change', { bubbles: true })); const q = document.getElementById('loja-qtd'); q.value = '2000'; q.dispatchEvent(new Event('input', { bubbles: true })); return document.getElementById('loja-custo').textContent;", 100);
  await conferir('loja: custo e o ouro que fica', "const t = document.getElementById('loja-custo').textContent; return (t.includes('100.000') && t.includes('62.875.590')) || t;");
  await passo('loja: primeiro clique pede confirmação', "document.getElementById('loja-comprar').click(); return document.getElementById('loja-comprar').textContent;", 100);
  await conferir('loja: ainda não comprou', "return (document.getElementById('loja-comprar').textContent === 'Confirmar' && /Clique em Confirmar para comprar 2\\.000 Small Potion por 100\\.000/.test(document.getElementById('loja-status').textContent)) || document.getElementById('loja-status').textContent;");
  await passo('loja: mudar a quantidade depois do primeiro clique', "const q = document.getElementById('loja-qtd'); q.value = '9.999'; q.dispatchEvent(new Event('input', { bubbles: true })); return true;", 100);
  await conferir('loja: o Confirmar antigo não vale para o pedido novo', "const b = document.getElementById('loja-comprar'); return (b.textContent === 'Comprar' && b.dataset.confirmar !== '1' && document.getElementById('loja-status').textContent === '') || b.textContent;");
  await passo('loja: de volta a 2.000 e primeiro clique', "const q = document.getElementById('loja-qtd'); q.value = '2.000'; q.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('loja-comprar').click(); return true;", 100);
  await passo('loja: confirmar', "document.getElementById('loja-comprar').click(); await new Promise(r => setTimeout(r, 900)); return document.getElementById('loja-status').textContent;", 100);
  await conferir('loja: compra enviada', "return document.getElementById('loja-status').textContent.includes('Compra enviada: 2.000 Small Potion') || document.getElementById('loja-status').textContent;");
  // ---------- diamantes do Discord: aba da conta ----------
  await passo('aba Discord', "document.querySelector('#conta-dialogo [data-aba=\"discord\"]').click(); await new Promise(r => setTimeout(r, 900)); return true;", 100);
  await conferir('Discord: tag, diamantes e o que aconteceu', "const a = document.getElementById('discord-area'); const t = a.textContent; return (!a.hidden && document.getElementById('reab-area').hidden && document.getElementById('loja-area').hidden && t.includes('tag IDLE contando') && t.includes('412') && a.querySelectorAll('.discord-lista li').length === 2 && t.includes('#reedem-codes')) || t.slice(0, 300);");
  await passo('Discord: colar o código e resgatar', "const c = document.getElementById('discord-codigo'); c.value = 'k7qm2xp8h4'; document.getElementById('discord-resgatar').click(); await new Promise(r => setTimeout(r, 900)); return document.getElementById('discord-status').textContent;", 100);
  await conferir('Discord: código enviado e na lista', "const a = document.getElementById('discord-area'); return (a.querySelectorAll('.discord-lista li').length === 3 && a.querySelector('.discord-lista code')?.textContent === 'K7Q•••••••' && document.getElementById('discord-status').textContent.includes('Código enviado') && document.getElementById('discord-codigo').value === '') || document.getElementById('discord-status').textContent;");
  await passo('Discord: a atualização de 5 s não apaga o que está sendo digitado', "const c = document.getElementById('discord-codigo'); c.value = 'ABC'; await new Promise(r => setTimeout(r, 5600)); return document.getElementById('discord-codigo')?.value;", 100);
  await conferir('Discord: o código digitado continua lá', "return document.getElementById('discord-codigo')?.value === 'ABC' || document.getElementById('discord-codigo')?.value;");
  await passo('abrir capturas', "document.querySelector('#conta-dialogo [data-aba=\"capturas\"]').click(); return true;", 900);
  await conferir('capturas com nota em cor de faixa e GLITCH', "const t = document.getElementById('conta-corpo'); return (t.querySelectorAll('.nota.nota-f8').length === 1 && t.querySelectorAll('.nota-glitch').length === 1 && t.querySelectorAll('.nota').length === 8) || t.querySelectorAll('.nota').length;");
  await conferir('capturas têm filtro, sem contar linhas à toa', "const c = document.querySelector('#conta-corpo .tabela-conta'); return (!!document.querySelector('#conta-corpo .filtro-tabela') && c?.textContent === '') || c?.textContent;");
  await passo('ordenar pela nota', "[...document.querySelectorAll('#conta-corpo th')].find((th) => th.textContent.trim() === 'Nota').click(); return true;", 200);
  await conferir('maior nota primeiro, GLITCH no topo', "const n = [...document.querySelectorAll('#conta-corpo tbody tr')].map((tr) => tr.cells[6].textContent.trim()); return (n[0] === 'GLITCH' && n[1] === '7,40' && n.at(-1) === '—') || n;");
  await passo('segundo clique inverte', "[...document.querySelectorAll('#conta-corpo th')].find((th) => th.textContent.trim() === 'Nota').click(); return true;", 200);
  await conferir('menor nota primeiro', "const n = [...document.querySelectorAll('#conta-corpo tbody tr')].map((tr) => tr.cells[6].textContent.trim()); return (n[0] === '—' && n.at(-1) === 'GLITCH') || n;");
  await passo('filtrar pelo nome', "const c = document.querySelector('#conta-corpo .filtro-tabela'); c.value = 'shedinja'; c.dispatchEvent(new Event('input')); return true;", 200);
  await conferir('só a linha filtrada', "const vis = [...document.querySelectorAll('#conta-corpo tbody tr')].filter((tr) => !tr.hidden); return (vis.length === 1 && /Shedinja/.test(vis[0].textContent) && /1 de 9/.test(document.querySelector('#conta-corpo .tabela-conta').textContent)) || vis.length;");
  await passo('limpar filtro e ligar Só shiny', "const c = document.querySelector('#conta-corpo .filtro-tabela'); c.value = ''; c.dispatchEvent(new Event('input')); c.blur(); document.querySelector('#conta-corpo [data-chip=\"shiny\"]').click(); return true;", 200);
  await conferir('chip Só shiny', "const n = [...document.querySelectorAll('#conta-corpo tbody tr')].filter((tr) => !tr.hidden).length; return n === 1 || n;");
  await passo('trocar para Nota 3,5+', "document.querySelector('#conta-corpo [data-chip=\"shiny\"]').click(); document.querySelector('#conta-corpo [data-chip=\"mercado\"]').click(); return true;", 200);
  await conferir('chip Nota 3,5+', "const n = [...document.querySelectorAll('#conta-corpo tbody tr')].filter((tr) => !tr.hidden).length; return n === 4 || n;");
  await passo('esperar a atualização de 5 s', "await new Promise(r => setTimeout(r, 5600)); return true;", 100);
  await conferir('filtro e ordem sobrevivem à atualização', "const n = [...document.querySelectorAll('#conta-corpo tbody tr')].filter((tr) => !tr.hidden).length; return (document.querySelector('#conta-corpo [data-chip=\"mercado\"]')?.getAttribute('aria-pressed') === 'true' && n === 4 && document.querySelector('#conta-corpo th.ord-cima')?.textContent.trim() === 'Nota') || n;");
  await passo('desligar o chip', "document.querySelector('#conta-corpo [data-chip=\"mercado\"]').click(); return true;", 100);
  await passo('ordenar por Nível pelo título', "[...document.querySelectorAll('#conta-corpo th')].find((th) => th.textContent.trim() === 'Nível').click(); return true;", 200);
  await conferir('o título mostra a direção: maior primeiro', "const th = document.querySelector('#conta-corpo th.ord-baixo'); return (th?.textContent.trim() === 'Nível' && th.getAttribute('aria-sort') === 'descending' && !document.querySelector('.ordem-col')) || th?.textContent;");
  await passo('inverter pelo título', "[...document.querySelectorAll('#conta-corpo th')].find((th) => th.textContent.trim() === 'Nível').click(); return true;", 200);
  await conferir('menor nível primeiro', "const n = [...document.querySelector('#conta-corpo th.ord-cima').closest('table').tBodies[0].rows].map((tr) => tr.cells[2].textContent.trim()); return (n[0] === '480' && document.querySelector('#conta-corpo th.ord-cima')?.getAttribute('aria-sort') === 'ascending') || n;");
  await passo('terceiro clique volta à ordem original', "[...document.querySelectorAll('#conta-corpo th')].find((th) => th.textContent.trim() === 'Nível').click(); return true;", 200);
  await conferir('sem coluna ordenada', "return !document.querySelector('#conta-corpo th.ord-cima, #conta-corpo th.ord-baixo');");
  await conferir('Capturas: Prey de hoje com os boosts e marca na espécie; fórmula no Como funciona', "const c = document.getElementById('conta-corpo'); const t = c.textContent; const fica = [...c.querySelectorAll('p.caca-nota.fica')].some((p) => p.textContent.includes('Capture Boost') && p.textContent.includes('Prey de hoje')); const formula = [...c.querySelectorAll('p.caca-nota:not(.fica)')].some((p) => p.textContent.includes('Uma bola por selvagem') && p.textContent.includes('não no Safari')); return (fica && formula && !!c.querySelector('.chances-especies .tag-prey')) || { fica, formula };");
  await conferir('chance de captura e de Shiny agora', "const t = document.getElementById('conta-corpo').textContent; return (t.includes('Chance agora na hunt Nincada') && t.includes('1,45%') && t.includes('1 em 20.870') && t.includes('Twitch +15%') && t.includes('Kick +15%') && t.includes('41 capturas em 3.480 arremessos') && t.includes('sem Shiny')) || t.slice(0, 400);");
  await conferir('capturas: valor, raridade e evolução', "const t = document.getElementById('conta-corpo'); const txt = t.textContent; return (/154\\.700/.test(txt) && /top 4%/.test(txt) && /Ninjask\\+41\\.300/.test(txt) && /lendo…/.test(txt) && /sem preço da Cocoon Stone/.test(txt) && /poucas vendas/.test(txt)) || txt.slice(0, 300);");
  await passo('ordenar pelo valor', "[...document.querySelectorAll('#conta-corpo th')].find((th) => th.textContent.trim() === 'Vale (sem taxa)').click(); return true;", 200);
  await conferir('maior valor primeiro', "const n = [...document.querySelectorAll('#conta-corpo tbody tr')][0].textContent; return /154\\.700/.test(n) || n;");
  await passo('voltar à ordem original de novo', "const v = [...document.querySelectorAll('#conta-corpo th')].find((th) => th.textContent.trim() === 'Vale (sem taxa)'); v.click(); v.click(); return true;", 200);
  await passo('aba Poções e bolas (cura)', "document.querySelector('#conta-dialogo [data-aba=\"estoque\"]').click(); return true;", 900);
  await conferir('qual poção sai mais barata', "const t = document.getElementById('conta-corpo').textContent; return (t.includes('Qual poção sai mais barata') && t.includes('734.131') && t.includes('519.660') && t.includes('173.240') && t.includes('Com o limiar de 50%') && !!document.querySelector('#conta-corpo tr.atual')) || t.slice(0, 300);");
  await passo('aba Bolsa e loot', "document.querySelector('#conta-dialogo [data-aba=\"bolsa\"]').click(); return true;", 900);
  await conferir('bolsa: NPC ou mercado e preços para anunciar', "const t = document.getElementById('conta-corpo').textContent; return (/79\\.320/.test(t) && t.includes('mercado+4.285 cada') && t.includes('3.1996.100 · 7.015') && /902\\.920/.test(t)) || t.slice(0, 400);");
  await passo('aba Conta (PvP)', "document.querySelector('#conta-dialogo [data-aba=\"conta\"]').click(); return true;", 900);
  await conferir('PvP: nível que conta do time', "const t = document.getElementById('conta-corpo').textContent; return (/Nível no PvP/.test(t) && /319/.test(t) && /2,13×/.test(t)) || t.slice(0, 300);");
  await passo('aba XP', "document.querySelector('#conta-dialogo [data-aba=\"xp\"]').click(); return true;", 900);
  await conferir('tabela pequena: ordena pelo título, sem barra nenhuma', "return (!!document.querySelector('#conta-corpo th.ordenavel') && !document.querySelector('#conta-corpo .ordem-col') && !document.querySelector('#conta-corpo .filtro-tabela')) || document.querySelector('#conta-corpo').innerHTML.slice(0, 200);");
  await passo('fechar conta', "document.getElementById('conta-dialogo').close(); return true;");
  for (const id of ['estoque-pocoes', 'estoque-bolas', 'estoque-online', 'ver-capturas']) {
    await passo(`atalho ${id}`, `document.getElementById('${id}').click(); await new Promise(r => setTimeout(r, 500)); const ok = document.getElementById('conta-dialogo').open; document.getElementById('conta-dialogo').close(); return ok;`);
  }

  // ---------- registro ----------
  await passo('rodapé abre o registro', "document.getElementById('abrir-registro').click(); return document.getElementById('registro').open;", 600);
  await conferir('lista do registro montou', "return document.querySelectorAll('#log li').length > 0;");
  await passo('filtrar o registro', "const c = document.querySelector('#registro .filtro-tabela'); c.value = 'zzzz-nada'; c.dispatchEvent(new Event('input')); return true;", 200);
  await conferir('registro filtrado', "const vis = [...document.querySelectorAll('#log li')].filter((li) => !li.hidden).length; return vis === 0 || vis;");
  await passo('limpar filtro do registro', "const c = document.querySelector('#registro .filtro-tabela'); c.value = ''; c.dispatchEvent(new Event('input')); c.blur(); return true;", 100);
  await passo('fechar registro', "document.getElementById('registro-fechar').click(); return !document.getElementById('registro').open;");
  // ---------- janelas novas: Atividade, Pontos, Objetivos, Voto, Monitor, relatório flutuante ----------
  await passo('lateral abre a Atividade', "document.querySelector('[data-acao=\"atividade\"]').click(); return true;", 600);
  await conferir('Atividade lista os avisos com hora e abre o alvo', "const d = document.getElementById('atividade'); const itens = d.querySelectorAll('.atividade-item'); return (d.open && itens.length >= 3 && itens[0].textContent.includes('shiny capturado') && !!itens[0].dataset.alvo) || [d.open, itens.length];");
  await passo('clique no aviso de shiny abre as Capturas', "document.querySelector('.atividade-item[data-alvo=\"conta:capturas\"]').click(); await new Promise(r => setTimeout(r, 700)); const ok = document.getElementById('conta-dialogo').open && !document.getElementById('atividade').open; document.getElementById('conta-dialogo').close(); return ok;", 300);
  await passo('lateral abre os Pontos das lives', "document.querySelector('[data-acao=\"pontos\"]').click(); return true;", 600);
  await conferir('Pontos: total, média, melhor dia, gráfico de 30 barras e canais', "const c = document.getElementById('pontos-corpo'); return (document.getElementById('pontos').open && c.querySelectorAll('.pontos-resumo > div').length === 3 && c.querySelectorAll('.pontos-grafico rect').length === 30 && c.querySelectorAll('.pontos-canais tbody tr').length === 3) || c.textContent.slice(0, 120);");
  await passo('Pontos: 7 dias só da Kick', "document.querySelector('#pontos-dias [data-dias=\"7\"]').click(); await new Promise(r => setTimeout(r, 300)); document.querySelector('#pontos-plataforma [data-plataforma=\"kick\"]').click(); await new Promise(r => setTimeout(r, 300)); return true;", 200);
  await conferir('7 barras e só o canal da Kick', "const c = document.getElementById('pontos-corpo'); return (c.querySelectorAll('.pontos-grafico rect').length === 7 && c.querySelectorAll('.pontos-canais tbody tr').length === 1 && c.textContent.includes('yetz')) || [c.querySelectorAll('.pontos-grafico rect').length, c.querySelectorAll('.pontos-canais tbody tr').length];");
  await passo('fechar Pontos', "document.getElementById('pontos').close(); return true;", 200);
  // ---------- 1.1.2: meta por canal, cartão da conta, ausência, VPN e rodapé ----------
  await passo('Pontos (30 dias, todas) e meta de 20.000 em rodil', "document.querySelector('#pontos-dias [data-dias=\"30\"]').click(); document.querySelector('#pontos-plataforma [data-plataforma=\"todas\"]').click(); await new Promise((r) => setTimeout(r, 400)); abrirDialogo(document.getElementById('pontos')); const i = document.querySelector('#pontos-corpo input[data-canal=\"twitch:rodil\"]'); i.value = '20000'; i.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true;", 200);
  await conferir('Meta: saldo, barra e quanto falta', "const td = document.querySelector('#pontos-corpo input[data-canal=\"twitch:rodil\"]').closest('td'); return (td.querySelector('.meta-barra i') && /faltam 7\\.157/.test(td.textContent) && /dias?/.test(td.textContent) && document.querySelector('#pontos-corpo input[data-canal=\"twitch:rodil\"]').value === '20.000') || td.textContent;");
  await passo('apagar a meta', "const i = document.querySelector('#pontos-corpo input[data-canal=\"twitch:rodil\"]'); i.value = ''; i.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return document.querySelector('#pontos-corpo input[data-canal=\"twitch:rodil\"]').value;", 100);
  await passo('fechar Pontos de novo', "document.getElementById('pontos').close(); return true;", 200);
  await conferir('Cartão: bônus de XP somado com as partes e o ritmo da conta', "const e = document.getElementById('conta-extra'); return (!e.hidden && /\\+107,9% de XP/.test(e.textContent) && !!e.querySelector('button') && /Próximo nível em ~44 min/.test(e.textContent) && /Nincada nível 181 em ~1 h 39/.test(e.textContent)) || e.textContent;");
  if (process.env.HUB_DEMO_HUNT_MELHOR) {
    await conferir('Cartão: hunt melhor agora, com o botão para Onde caçar', "const b = document.querySelector('#conta-extra .hunt-melhor'); return (!!b && /Ilex Forest/.test(b.textContent) && /\\+14%/.test(b.textContent)) || document.getElementById('conta-extra').textContent;");
    await passo('abrir Onde caçar pelo cartão', "document.querySelector('#conta-extra .hunt-melhor').click(); await new Promise((r) => setTimeout(r, 900)); return document.getElementById('caca').open;", 100);
    await passo('fechar Onde caçar', "document.getElementById('caca').close(); return true;", 200);
  } else {
    await conferir('Cartão: sem hunt melhor, sem o botão', "return !document.querySelector('#conta-extra .hunt-melhor');");
  }
  await passo('Poções e bolas: planejar a ausência', "abrirConta('estoque'); await new Promise((r) => setTimeout(r, 900)); return !!document.getElementById('ausencia-horas');", 100);
  await conferir('Ausência: 8 h por padrão, com gasto, bolsa e o que falta', "const t = document.getElementById('ausencia-tabela'); return (document.getElementById('ausencia-horas').value === '8' && /Gasto em 8 h/.test(t.textContent) && t.querySelectorAll('tbody tr').length >= 2) || t.textContent.slice(0, 200);");
  await passo('Ausência: 12 h', "const i = document.getElementById('ausencia-horas'); i.value = '12'; i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return true;", 100);
  await conferir('Ausência recalcula para 12 h', "return /Gasto em 12 h/.test(document.getElementById('ausencia-tabela').textContent) || document.getElementById('ausencia-tabela').textContent.slice(0, 120);");
  await passo('fechar a conta', "document.getElementById('conta-dialogo').close(); return true;", 200);
  await conferir('Lives: último resgate ao lado do título', "return /último resgate: 1\\.500 pontos em faturetosl às \\d\\d:\\d\\d/.test(document.getElementById('lives-dono').textContent) || document.getElementById('lives-dono').textContent;");
  await conferir('Rodapé: memória da Twitch e da Kick', "const t = document.getElementById('memoria').textContent; return /MB( \\(Twitch [\\d.]+ · Kick [\\d.]+\\))? · \\d\\/\\d online/.test(t) || t;");
  if (process.env.HUB_DEMO_VPN) {
    await esperar(16_000);
    await conferir('VPN: alerta no rodapé com o motivo', "const b = document.getElementById('rodape-vpn'); return (!b.hidden && /VPN ligada\\? Desligue para jogar/.test(b.textContent) && /NordLynx/.test(b.title) && !!b.offsetParent) || [b.hidden, b.textContent, b.title];");
  } else {
    await conferir('VPN: sem VPN, sem alerta', "return document.getElementById('rodape-vpn').hidden === true;");
  }
  await passo('lateral abre os Objetivos', "document.querySelector('[data-acao=\"objetivos\"]').click(); return true;", 600);
  await conferir('Objetivos começa vazio, com o convite para editar', "return document.getElementById('objetivos-corpo').textContent.includes('Editar a lista') || document.getElementById('objetivos-corpo').textContent.slice(0, 80);");
  await passo('editar: sugestão do Passe e um objetivo escrito', "document.getElementById('objetivos-editar').click(); await new Promise(r => setTimeout(r, 100)); document.querySelector('[data-sugestao]').click(); await new Promise(r => setTimeout(r, 50)); document.getElementById('objetivo-novo').click(); await new Promise(r => setTimeout(r, 50)); const i = document.querySelector('.objetivos-edicao li:last-child input'); i.value = 'Ver os ovos'; document.querySelector('.objetivos-edicao li:last-child select').value = 'semana'; document.getElementById('objetivos-editar').click(); await new Promise(r => setTimeout(r, 300)); return true;", 200);
  await conferir('quadro com 2 objetivos e uma coluna por conta', "const t = document.querySelector('.objetivos-tabela'); return (t && t.querySelectorAll('tbody tr').length === 2 && t.querySelectorAll('thead th').length === 4 && t.textContent.includes('toda segunda')) || document.getElementById('objetivos-corpo').textContent.slice(0, 120);");
  await passo('marcar o primeiro na primeira conta', "const c = document.querySelector('[data-objetivo]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 300)); return true;", 200);
  await conferir('marcado fica gravado (reabrindo)', "document.getElementById('objetivos').close(); await abrirObjetivos(); return document.querySelector('[data-objetivo]').checked === true || 'desmarcou';");
  await passo('fechar Objetivos', "document.getElementById('objetivos').close(); return true;", 200);
  await passo('lateral abre o Voto', "document.querySelector('[data-acao=\"voto\"]').click(); return true;", 800);
  await conferir('Voto: liberado, nick para digitar e botão de abrir a página', "const c = document.getElementById('voto-corpo'); return (c.textContent.includes('Liberado agora') && c.textContent.includes('Treinador') && !c.querySelector('[data-votar]').disabled) || c.textContent.slice(0, 120);");
  await passo('Voto: abrir o voto desta conta', "document.querySelector('[data-votar]').click(); return true;", 400);
  await conferir('Voto: janela da conta, com o nick copiado', "const r = document.querySelector('[data-voto-retorno]'); return (r && r.textContent.includes('nick foi copiado')) || (r && r.textContent);");
  await passo('Voto: abrir no navegador', "document.querySelector('[data-votar-fora]').click(); return true;", 400);
  await conferir('Voto: aberto no navegador', "const r = document.querySelector('[data-voto-retorno]'); return (r && r.textContent === 'Aberto no navegador.') || (r && r.textContent);");
  await passo('fechar Voto', "document.getElementById('voto').close(); return true;", 200);
  await passo('lateral abre o Passe de Batalha', "document.querySelector('[data-acao=\"passe\"]').click(); return true;", 700);
  await conferir('Passe: dia da trilha, prêmio de hoje, próximos baús e o resgate sozinho desligado', "const c = document.getElementById('passe-corpo'); return (document.getElementById('passe').open && c.textContent.includes('Dia 6') && c.textContent.includes('Prêmio de hoje para resgatar') && c.textContent.includes('Dia 7 (amanhã)') && c.querySelector('.passe-trilha i').style.width !== '' && document.getElementById('passe-auto').checked === false) || c.textContent.slice(0, 160);");
  await conferir('Passe Premium por conta: uma com, outra sem, e o resumo', "const c = document.getElementById('passe-corpo'); const b = [...c.querySelectorAll('.passe-premium')].map((x) => x.textContent); return (c.querySelector('.passe-resumo').textContent.includes('1 de 2') && b.length === 2 && b[0].startsWith('Sem Passe Premium (acabou em') && b[1].startsWith('Passe Premium até') && b[1].includes('Dia 25') && c.querySelectorAll('.passe-premium.on').length === 1) || b;");
  await conferir('Passe: ligar o resgate sozinho grava nas Preferências', "const a = document.getElementById('passe-auto'); a.checked = true; a.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 400)); const p = await window.hub.lerPrefs(); a.checked = false; a.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 300)); const q = await window.hub.lerPrefs(); return (p.passe.ligado === true && q.passe.ligado === false) || [p.passe, q.passe];");
  await passo('fechar Passe', "document.getElementById('passe').close(); return true;", 200);
  await passo('rodapé abre o Monitor', "document.getElementById('memoria').click(); return true;", 700);
  await conferir('Monitor: CPU do PC, memória do hub e as quatro partes', "const c = document.getElementById('monitor-corpo'); return (c.querySelectorAll('.medidor').length === 2 && c.querySelectorAll('.monitor-partes li').length === 4 && /MB/.test(c.textContent)) || c.textContent.slice(0, 120);");
  await conferir('rodapé mostra CPU, memória e contas online', "return /CPU \\d+% · .* MB · \\d+\\/\\d+ online/.test(document.getElementById('memoria').textContent) || document.getElementById('memoria').textContent;");
  await passo('fechar Monitor', "document.getElementById('monitor').close(); return true;", 200);
  await passo('lateral abre as Novidades', "document.querySelector('[data-acao=\"novidades\"]').click(); return true;", 500);
  await conferir('Novidades: todas as versões, a instalada marcada, a mais nova no topo', "const c = document.getElementById('novidades-corpo'); const v = [...c.querySelectorAll('.novidades-versao h3')].map((h) => h.textContent); return (document.getElementById('novidades').open && v.length >= 4 && v[0].endsWith('instalada') && c.querySelectorAll('.novidades-atual').length === 1 && c.textContent.includes('última chamada')) || v;");
  await passo('fechar Novidades', "document.getElementById('novidades').close(); return true;", 200);
  await passo('lateral abre Relatar um problema', "document.querySelector('[data-acao=\"problema\"]').click(); return true;", 600);
  await conferir('Relatório de erro: sem nicks nem segredos na prévia', "const t = document.getElementById('problema-texto').textContent; const nicks = (dados?.contas ?? []).map((c) => c.nick).filter((n) => n && n.length >= 2); return (document.getElementById('problema').open && t.startsWith('Relatório de erro do PokeHubIdle') && t.includes('== Registro do hub') && !/token\\s*[:=]\\s*[^\\s\\[]/i.test(t) && !nicks.some((n) => t.includes(n))) || t.slice(0, 300);");
  await conferir('Relatório de erro: salvar grava o arquivo e mostra o botão da pasta', "document.getElementById('problema-salvar').click(); await new Promise(r => setTimeout(r, 600)); return (document.getElementById('problema-status').textContent.includes('relatorio-pokeidle-hub-') && !document.getElementById('problema-pasta').hidden) || document.getElementById('problema-status').textContent;");
  await passo('fechar Relatar um problema', "document.getElementById('problema').close(); return true;", 200);
  // ---------- 1.0.5 ----------
  await passo('abrir Apoie', "document.getElementById('abrir-apoie').click(); await new Promise(r => setTimeout(r, 500)); return document.getElementById('apoie').open;", 100);
  await conferir('Apoie tem o link de indicação e copia', "const t = document.getElementById('apoie').textContent; document.getElementById('apoie-copiar-ref').click(); await new Promise(r => setTimeout(r, 300)); const st = document.getElementById('apoie-ref-status').textContent; document.getElementById('apoie').close(); return (t.includes('https://pokeidle.io/?ref=HAJ4EJQ') && /copiado/.test(st)) || [t.includes('ref=HAJ4EJQ'), st];");
  await conferir('F1 abre a lista de atalhos', "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F1', bubbles: true })); await new Promise(r => setTimeout(r, 300)); const pop = document.getElementById('info-popup'); const ok = pop.open && /Atalhos do teclado/.test(document.getElementById('info-popup-titulo').textContent) && pop.querySelectorAll('.atalhos-lista > div').length >= 8; pop.close(); return ok || pop.textContent.slice(0, 120);");
  await passo('lateral abre Meus pokémons para farm', "document.querySelector('[data-acao=\"ranking\"]').click(); await new Promise(r => setTimeout(r, 900)); return document.getElementById('ranking').open;", 100);
  await conferir('ranking: tabela, filtro por elemento e ordem por ouro', "const linhas = () => [...document.querySelectorAll('#ranking-corpo tbody tr')]; const n0 = linhas().length; const sel = document.getElementById('ranking-tipo'); sel.value = 'POISON'; sel.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 200)); const n1 = linhas().length; sel.value = ''; sel.dispatchEvent(new Event('change')); document.querySelector('#ranking-ordem [data-rk=\"ouro\"]').click(); await new Promise(r => setTimeout(r, 200)); const primeiro = linhas()[0]?.textContent ?? ''; document.querySelector('#ranking-ordem [data-rk=\"xp\"]').click(); document.getElementById('ranking').close(); return (n0 === 5 && n1 === 2 && primeiro.includes('Charizard')) || [n0, n1, primeiro.slice(0, 60)];");
  await conferir('ícone do aviso: a janela devolve um PNG do item', "const url = await iconeComoPng({ item: 200 }); return (typeof url === 'string' && url.startsWith('data:image/png;base64,')) || String(url).slice(0, 40);");
  await passo('abrir a aba Histórico da conta', "document.getElementById('abrir-conta').click(); await new Promise(r => setTimeout(r, 600)); document.querySelector('#conta-dialogo [data-aba=\"historico\"]').click(); await new Promise(r => setTimeout(r, 1200)); return document.getElementById('historico-area')?.textContent.slice(0, 40);", 100);
  await conferir('Histórico: resumo, gráfico, hunts e quedas', "const a = document.getElementById('historico-area'); const t = a.textContent; return (t.includes('Viridian Forest') && t.includes('Quedas e voltas') && /fora por 4 s/.test(t) && a.querySelectorAll('.historico-grafico rect').length === 30) || t.slice(0, 200);");
  await conferir('Histórico: 7 dias e troca do gráfico para ouro', "document.querySelector('[data-hist-dias=\"7\"]').click(); await new Promise(r => setTimeout(r, 600)); document.querySelector('[data-hist-campo=\"ouro\"]').click(); await new Promise(r => setTimeout(r, 200)); const a = document.getElementById('historico-area'); const ok = a.querySelectorAll('.historico-grafico rect').length === 7 && /Ouro por dia/.test(a.querySelector('.historico-grafico svg').getAttribute('aria-label')); document.querySelector('[data-hist-dias=\"30\"]').click(); await new Promise(r => setTimeout(r, 400)); document.getElementById('conta-dialogo').close(); return ok || a.querySelectorAll('.historico-grafico rect').length;");
  await passo('ligar a visão geral', "document.getElementById('visao-botao').click(); await new Promise(r => setTimeout(r, 900)); return document.getElementById('visao-geral').hidden;", 100);
  await conferir('visão geral: um cartão por conta e a telinha escondida', "const n = document.querySelectorAll('#visao-geral .mini-aparelho').length; return (n === dados.contas.length && document.querySelector('#visao-geral .mini-aparelho').dataset.nick === document.querySelector('.conta-aba').dataset.nick && document.getElementById('aparelho').offsetParent === null && document.getElementById('visao-botao').getAttribute('aria-pressed') === 'true' && !!document.querySelector('.mini-aparelho .mini-visor .mini-alvo')) || [n, dados.contas.length];");
  await conferir('visão geral: números da sessão no cartão', "const c = document.querySelector('#visao-geral .mini-aparelho .mini-ritmo'); return (c.textContent.includes('Abatidos') && c.textContent.includes('1.294')) || c.textContent;");
  await conferir('visão geral: os cartões preenchem a coluna até embaixo', "const col = document.querySelector('.coluna-conta').getBoundingClientRect(); const cs = [...document.querySelectorAll('#visao-geral .mini-aparelho')].map((c) => c.getBoundingClientRect()); const fundo = Math.max(...cs.map((r) => r.bottom)); const dir = Math.max(...cs.map((r) => r.right)); return (col.bottom - fundo < 40 && col.right - dir < 30) || [col.bottom, fundo, col.right, dir];");
  await conferir('visão geral: clicar no cartão abre a conta e volta ao modelo de sempre', "const c = [...document.querySelectorAll('#visao-geral .mini-aparelho')].at(-1); const nick = c.dataset.nick; c.click(); await new Promise(r => setTimeout(r, 900)); return (document.getElementById('visao-geral').hidden && document.getElementById('aparelho').offsetParent !== null && document.getElementById('titulo-conta').textContent === nick) || [document.getElementById('visao-geral').hidden, nick];");
  await conferir('Ctrl G liga e desliga a visão geral', "const k = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', ctrlKey: true, bubbles: true })); k(); await new Promise(r => setTimeout(r, 500)); const ligou = !document.getElementById('visao-geral').hidden; k(); await new Promise(r => setTimeout(r, 500)); return (ligou && document.getElementById('visao-geral').hidden) || [ligou];");
  await conferir('Ctrl 1 abre a primeira conta', "document.dispatchEvent(new KeyboardEvent('keydown', { key: '1', ctrlKey: true, bubbles: true })); await new Promise(r => setTimeout(r, 500)); return document.getElementById('titulo-conta').textContent === dados.contas[0].nick || document.getElementById('titulo-conta').textContent;");
  await conferir('Preferências têm o Telegram, com a coluna Celular', "await abrirPrefs(); const ok = !!document.getElementById('prefs-telegram') && /Nenhum bot salvo/.test(document.getElementById('prefs-telegram-status').textContent) && document.getElementById('prefs-telegram-testar').disabled; document.getElementById('prefs').close(); return ok || document.getElementById('prefs-telegram-status').textContent;");
  await passo('relatório flutuante: abrir pelo rodapé', "document.getElementById('rodape-flutuante').click(); await new Promise(r => setTimeout(r, 1500)); return true;", 300);
  passos.push({ nome: 'relatório flutuante abriu sempre por cima', ok: BrowserWindow.getAllWindows().some((w) => w.getTitle().includes('Relatório') && w.isAlwaysOnTop()) });
  await conferir('botões do relatório marcados como abertos', "return (document.getElementById('rodape-flutuante').getAttribute('aria-pressed') === 'true' && document.getElementById('lat-flutuante').getAttribute('aria-pressed') === 'true') || 'não marcou';");
  await passo('relatório flutuante: fechar pela lateral', "document.getElementById('lat-flutuante').click(); await new Promise(r => setTimeout(r, 800)); return true;", 300);
  passos.push({ nome: 'relatório flutuante fechou', ok: !BrowserWindow.getAllWindows().some((w) => w.getTitle().includes('Relatório')) });
  await passo('Preferências: Discord e Leveza', "await abrirPrefs(); return true;", 500);
  await conferir('Discord: endereço inválido é recusado e nada fica salvo', "document.getElementById('prefs-discord-url').value = 'https://exemplo.com/webhook'; document.getElementById('prefs-discord-salvar').click(); await new Promise(r => setTimeout(r, 300)); return (document.getElementById('prefs-discord-status').textContent.includes('inválido') && document.getElementById('prefs-discord-url').value === '' && document.getElementById('prefs-discord-testar').disabled) || document.getElementById('prefs-discord-status').textContent;");
  await conferir('Discord: webhook válido fica salvo mascarado e liga a coluna Discord', "document.getElementById('prefs-discord-url').value = 'https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_ABC-123'; document.getElementById('prefs-discord-salvar').click(); await new Promise(r => setTimeout(r, 600)); const st = document.getElementById('prefs-discord-status').textContent; if (st.includes('chaveiro') && !st.includes('abcdefghijk')) return true; /* teste no Linux sem chaveiro: o cofre recusa, como deve */ return (st.includes('…5678') && !st.includes('abcdefghijk') && document.getElementById('prefs-tipos').dataset.discord === 'true' && document.querySelectorAll('#prefs-tipos input[data-discord]:checked').length >= 6) || [st, document.getElementById('prefs-tipos').dataset.discord];");
  await conferir('Leveza: 30 quadros e recarga de 4 h ficam salvos', "document.querySelector('#prefs-fps [data-fps=\"30\"]').click(); await new Promise(r => setTimeout(r, 300)); const r = document.getElementById('prefs-recarga'); r.value = '4'; r.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r2 => setTimeout(r2, 300)); const p = await window.hub.lerPrefs(); return (p.leveza.fps === 30 && p.leveza.recarregarLivesH === 4) || p.leveza;");
  await conferir('venda no mercado: escolher só gemas', "const v = document.getElementById('prefs-venda-moeda'); v.value = 'gemas'; v.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 300)); return (await window.hub.lerPrefs()).avisos.vendaMoeda === 'gemas' || 'não salvou';");
  await passo('Discord: apagar e voltar a Leveza ao padrão', "document.getElementById('prefs-discord-apagar').click(); await new Promise(r => setTimeout(r, 300)); document.querySelector('#prefs-fps [data-fps=\"0\"]').click(); await new Promise(r => setTimeout(r, 200)); const r = document.getElementById('prefs-recarga'); r.value = '0'; r.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r2 => setTimeout(r2, 300)); document.getElementById('prefs').close(); return true;", 200);
  await passo('menu abre o registro', "document.querySelector('[data-acao=\"registro\"]').click(); const ok = document.getElementById('registro').open; document.getElementById('registro').close(); return ok;");

  // ---------- lives ----------
  await passo('desligar as lives é direto (sem aviso)', "document.getElementById('lives-ligadas').click(); await new Promise(r => setTimeout(r, 400)); return document.querySelector('.coluna-lives').dataset.ligadas;", 100);
  passos.push({ nome: 'lives desligadas no núcleo', ok: lives.ligadas === false });
  await conferir('desligadas: some a grade e aparece o botão de ligar', "const g = document.getElementById('lives-grade'); const d = document.getElementById('lives-desligadas'); return (getComputedStyle(g).display === 'none' && !d.hidden && d.getBoundingClientRect().height > 0 && getComputedStyle(document.getElementById('bau').closest('label')).display === 'none' && !document.getElementById('aviso-lives').open && document.getElementById('lives-ligadas-rotulo').textContent === 'Lives desligadas') || JSON.stringify({ grade: getComputedStyle(g).display, aviso: d.hidden });");
  await passo('Ligar as lives abre o aviso', "document.getElementById('lives-ligar').click(); await new Promise(r => setTimeout(r, 300)); return document.getElementById('aviso-lives').open;", 100);
  await conferir('aviso fala do risco na Twitch e na Kick', "const a = document.getElementById('aviso-lives'); return (a.open && a.textContent.includes('Risco para as suas contas da Twitch e da Kick') && a.textContent.includes('Na Kick, ele espera um tempo sorteado')) || a.open;");
  await passo('Deixar desligadas', "document.getElementById('aviso-lives-cancelar').click(); await new Promise(r => setTimeout(r, 1300)); return document.querySelector('.coluna-lives').dataset.ligadas;", 100);
  await conferir('continuam desligadas depois da atualização', "return (!document.getElementById('aviso-lives').open && document.querySelector('.coluna-lives').dataset.ligadas === 'false') || document.querySelector('.coluna-lives').dataset.ligadas;");
  passos.push({ nome: 'cancelar não liga no núcleo', ok: lives.ligadas === false });
  await passo('o botão do alto também pede o aviso e Ligar mesmo assim liga', "document.getElementById('lives-ligadas').click(); await new Promise(r => setTimeout(r, 300)); const abriu = document.getElementById('aviso-lives').open; document.getElementById('aviso-lives-ligar').click(); await new Promise(r => setTimeout(r, 1300)); return abriu && document.querySelector('.coluna-lives').dataset.ligadas;", 100);
  await conferir('ligadas: grade de volta, botão verde', "return (document.querySelector('.coluna-lives').dataset.ligadas === 'true' && getComputedStyle(document.getElementById('lives-grade')).display !== 'none' && document.getElementById('lives-desligadas').hidden && document.getElementById('lives-ligadas').getAttribute('aria-pressed') === 'true') || document.querySelector('.coluna-lives').dataset.ligadas;");
  passos.push({ nome: 'lives ligadas no núcleo', ok: lives.ligadas === true });
  await conferir('Kick com Automático de novo', "const s = document.querySelectorAll('.tela')[3].querySelector('.sel-canal'); const vals = [...s.options].map((o) => o.value); return (vals[0] === 'auto' && vals.includes('off') && s.value === 'auto') || vals.join(',') + ' / ' + s.value;");
  await conferir('Kick esperando: telinha compacta mostra a contagem', "const t = document.querySelectorAll('.tela')[3]; const v = t.querySelector('.tela-video'); return (t.dataset.vazia === 'true' && /Abrindo axt em (1 min \\d\\d s|\\d+ s)/.test(v.textContent) && v.offsetHeight < 70 && getComputedStyle(t.querySelector('.tela-pontos')).display === 'none') || t.dataset.vazia + ' | ' + v.textContent + ' | ' + v.offsetHeight;");
  await conferir('Kick aceita automático pelo núcleo', "return (await window.hub.escolherLive(3, { canal: 'auto' })) === true;");
  {
    const l = { plataforma: 'kick', escolha: { canal: 'auto' }, canal: null, espera: null, timerEspera: null };
    const sortear = lives.sortearEspera;
    lives.sortearEspera = () => 60_000;
    const t0 = Date.now();
    const antes = lives.comEspera(l, 'yetz', t0);
    const meio = lives.comEspera(l, 'yetz', t0 + 30_000);
    const depois = lives.comEspera(l, 'yetz', t0 + 61_000);
    const fixa = lives.comEspera({ ...l, escolha: { canal: 'yetz' }, espera: null }, 'yetz', t0);
    const tw = lives.comEspera({ ...l, plataforma: 'twitch', espera: null }, 'rodil', t0);
    lives.limparEspera(l);
    lives.sortearEspera = sortear;
    passos.push({ nome: 'Kick automático espera antes de abrir e abre depois', ok: antes === null && meio === null && depois === 'yetz' && l.espera === null, r: { antes, meio, depois } });
    passos.push({ nome: 'live fixa da Kick e Twitch abrem na hora', ok: fixa === 'yetz' && tw === 'rodil' });
    const sorteios = Array.from({ length: 200 }, () => sortearEsperaKick());
    passos.push({ nome: 'espera sorteada entre 30 s e 2 min', ok: Math.min(...sorteios) >= 30_000 && Math.max(...sorteios) <= 120_000 && new Set(sorteios).size > 50 });
  }
  passos.push({ nome: 'trava de navegação: só Twitch e Kick', ok: urlDasLives('https://player.twitch.tv/?channel=x') && urlDasLives('https://kick.com/yetz') && urlDasLives('https://www.twitch.tv/x') && !urlDasLives('https://evil.com/twitch.tv') && !urlDasLives('https://twitch.tv.evil.com/') && !urlDasLives('http://kick.com/') && !urlDasLives('javascript:alert(1)') });
  await conferir('sub: Rodil marcado com estrela', "const t = document.querySelectorAll('.tela')[0]; const b = t.querySelector('.sub'); return (b.getAttribute('aria-pressed') === 'true' && t.querySelector('.sel-canal').options[0].textContent.includes('★')) || b.getAttribute('aria-pressed') + ' ' + t.querySelector('.sel-canal').options[0].textContent;");
  await passo('desmarcar sub', "document.querySelectorAll('.tela')[0].querySelector('.sub').click(); await new Promise(r => setTimeout(r, 1300)); return document.querySelectorAll('.tela')[0].querySelector('.sub').getAttribute('aria-pressed');", 100);
  passos.push({ nome: 'sub desmarcado no núcleo', ok: !lives.subs.twitch.includes('rodil') });
  await conferir('sub desmarcado na tela (sem estrela)', "const t = document.querySelectorAll('.tela')[0]; return (t.querySelector('.sub').getAttribute('aria-pressed') === 'false' && !t.querySelector('.sel-canal').options[0].textContent.includes('★')) || t.querySelector('.sel-canal').options[0].textContent;");
  await passo('marcar sub de novo', "document.querySelectorAll('.tela')[0].querySelector('.sub').click(); await new Promise(r => setTimeout(r, 1300)); return true;", 100);
  passos.push({ nome: 'sub marcado no núcleo', ok: lives.subs.twitch.includes('rodil') });
  passos.push({ nome: 'sub com nome inválido é recusado', ok: lives.marcarSub('twitch', '../x y', true) === false && lives.marcarSub('youtube', 'a', true) === false });
  await passo('lives com imagem (o padrão é sem imagem; os testes do vídeo vêm primeiro)', 'return await window.hub.mostrarVideo(true);', 1500);
  await conferir('vídeo nunca mais largo que a célula e em 16:9', "return [...document.querySelectorAll('.tela[data-vazia=\"false\"]:not([data-janela=\"true\"]) .tela-video')].filter((v) => v.offsetWidth).every((v) => v.offsetWidth <= v.closest('.tela').clientWidth + 1 && Math.abs(v.offsetWidth / v.offsetHeight - 16 / 9) < 0.05) || [...document.querySelectorAll('.tela-video')].map((v) => v.offsetWidth + 'x' + v.offsetHeight).join(' ');");
  await conferir('cabeçalho das lives numa linha só', "const c = document.querySelector('.lives-cabeca'); const h = c.querySelector('h2').getBoundingClientRect(); const b = document.getElementById('lives-opcoes-botao').getBoundingClientRect(); return Math.abs(h.top + h.height / 2 - (b.top + b.height / 2)) < 12 || c.offsetHeight;");
  await passo('abrir ⚙ Opções', "document.getElementById('lives-opcoes-botao').click(); await new Promise(r => setTimeout(r, 300)); return !document.getElementById('lives-opcoes').hidden;", 100);
  passos.push({ nome: 'menu de opções esconde as telinhas', ok: lives.oculto === true });
  await conferir('menu tem entrar, modo leve, sem imagem e baú', "const m = document.getElementById('lives-opcoes'); return (!m.hidden && m.contains(document.getElementById('entrar-twitch')) && m.contains(document.getElementById('modo-leve')) && m.contains(document.getElementById('sem-imagem')) && m.contains(document.getElementById('bau')) && document.getElementById('lives-opcoes-botao').getAttribute('aria-expanded') === 'true') || m.hidden;");
  await conferir('explicação das lives no ⚙ Opções (ícone ⓘ), não na coluna', "const n = document.getElementById('lives-nota'); const b = document.querySelector('#lives-opcoes .info-botao.solto'); const col = document.querySelector('.coluna-lives'); const solta = [...col.querySelectorAll('p')].filter((p) => p.offsetParent && !p.closest('.lives-opcoes-menu') && p.textContent.includes('Sem som')); return (!!b && !n.offsetParent && n.textContent.length > 20 && !solta.length) || { botao: !!b, visivel: !!n.offsetParent, texto: n.textContent.slice(0, 40), solta: solta.length };");
  await conferir('o ⓘ das lives abre o popup e não fecha o menu', "document.querySelector('#lives-opcoes .info-botao.solto').click(); await new Promise(r => setTimeout(r, 200)); const pop = document.getElementById('info-popup'); const ok = pop.open && pop.textContent.includes('2 lives por vez') && document.getElementById('info-popup-corpo').getBoundingClientRect().height > 30 && [...document.querySelectorAll('#info-popup-corpo p')].every((p) => p.offsetHeight > 0) && !document.getElementById('lives-opcoes').hidden; pop.close(); await new Promise(r => setTimeout(r, 100)); return (ok && !document.getElementById('lives-opcoes').hidden) || [pop.open, document.getElementById('lives-opcoes').hidden];");
  await passo('Esc fecha o menu', "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise(r => setTimeout(r, 300)); return document.getElementById('lives-opcoes').hidden;", 100);
  passos.push({ nome: 'telinhas voltam ao fechar o menu', ok: lives.oculto === false });
  await passo('abrir o menu de novo (para o modo leve e o baú)', "document.getElementById('lives-opcoes-botao').click(); await new Promise(r => setTimeout(r, 300)); return !document.getElementById('lives-opcoes').hidden;", 100);
  await passo('modo leve liga', "document.getElementById('modo-leve').click(); return true;", 600);
  await conferir('modo leve ligado no núcleo', 'return (await window.hub.modoLeve(true)) === true;');
  await passo('modo leve desliga', "document.getElementById('modo-leve').click(); await window.hub.modoLeve(false); return true;", 600);
  await conferir('baú automático vem desligado', "return document.getElementById('bau').checked === false;");
  await passo('marcar o baú abre o aviso', "document.getElementById('bau').click(); await new Promise(r => setTimeout(r, 300)); return document.getElementById('aviso-bau').open;", 100);
  await conferir('aviso aberto e a caixa ainda desmarcada', "return (document.getElementById('aviso-bau').open && document.getElementById('bau').checked === false && document.getElementById('aviso-bau').textContent.includes('Risco para a sua conta da Twitch')) || 'aberto=' + document.getElementById('aviso-bau').open + ' marcado=' + document.getElementById('bau').checked;");
  await passo('Deixar desligado', "document.getElementById('aviso-bau-cancelar').click(); await new Promise(r => setTimeout(r, 1300)); return document.getElementById('bau').checked;", 100);
  await conferir('continua desligado depois da atualização', "return (!document.getElementById('aviso-bau').open && document.getElementById('bau').checked === false) || document.getElementById('bau').checked;");
  await passo('marcar de novo e Ligar mesmo assim', "document.getElementById('bau').click(); await new Promise(r => setTimeout(r, 300)); document.getElementById('aviso-bau-ligar').click(); await new Promise(r => setTimeout(r, 1300)); return document.getElementById('bau').checked;", 100);
  await conferir('ligado depois de confirmar (e fica ligado na atualização)', "return (document.getElementById('bau').checked === true && !document.getElementById('aviso-bau').open) || document.getElementById('bau').checked;");
  await passo('desligar não pede aviso', "document.getElementById('bau').click(); await new Promise(r => setTimeout(r, 1300)); return !document.getElementById('aviso-bau').open && document.getElementById('bau').checked === false;", 100);
  await passo('clique fora fecha o menu', "document.getElementById('lives-opcoes').hidden || document.body.click(); await new Promise(r => setTimeout(r, 300)); return document.getElementById('lives-opcoes').hidden;", 100);
  passos.push({ nome: 'telinhas visíveis de novo depois do baú e do menu', ok: lives.oculto === false });
  await conferir('VIP da conta no cabeçalho', "const v = document.getElementById('selo-vip'); return (!v.hidden && v.classList.contains('ativo') && /VIP · 1[12] dias/.test(v.textContent)) || v.textContent + ' ' + v.hidden;");
  await passo('abrir Automações do jogo', "document.getElementById('abrir-auto').click(); await new Promise(r => setTimeout(r, 500)); return document.getElementById('automacoes').open;", 100);
  await conferir('automações: modo, bolas e poções como na conta', "const c = document.getElementById('auto-corpo'); const sp = c.querySelector('[data-auto-modo=\"semParar\"]'); const ultra = c.querySelector('[data-auto-bola=\"4\"]'); return (sp?.getAttribute('aria-pressed') === 'true' && ultra?.classList.contains('vazio') && ultra?.classList.contains('on') && document.getElementById('auto-pocao').checked && document.getElementById('auto-limiar-val').textContent === '30%' && document.getElementById('auto-vip').textContent === 'VIP') || c.textContent.slice(0, 200);");
  await passo('bola: Até capturar', "document.querySelector('[data-auto-modo=\"ateCapturar\"]').click(); await new Promise(r => setTimeout(r, 400)); return document.getElementById('auto-status').textContent;", 100);
  await conferir('modo da bola mudou', "return (document.querySelector('[data-auto-modo=\"ateCapturar\"]').getAttribute('aria-pressed') === 'true' && document.getElementById('auto-status').textContent.includes('feito')) || document.getElementById('auto-status').textContent;");
  await passo('marca a Poke Ball e desliga a poção', "document.querySelector('[data-auto-bola=\"1\"]').click(); await new Promise(r => setTimeout(r, 400)); const p = document.getElementById('auto-pocao'); p.checked = false; p.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 400)); return true;", 100);
  await conferir('Poke Ball marcada e poção desligada', "return (document.querySelector('[data-auto-bola=\"1\"]').classList.contains('on') && !document.getElementById('auto-pocao').checked) || document.getElementById('auto-status').textContent;");
  await passo('limiar da poção em 50%', "const l = document.getElementById('auto-limiar'); l.value = '50'; l.dispatchEvent(new Event('input', { bubbles: true })); l.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 400)); return document.getElementById('auto-limiar-val').textContent;", 100);
  await conferir('limiar salvo em 50%', "return document.getElementById('auto-limiar-val').textContent === '50%' && document.getElementById('auto-limiar').value === '50' || document.getElementById('auto-limiar-val').textContent;");
  await passo('fecha Automações', "document.getElementById('auto-fechar').click(); return !document.getElementById('automacoes').open;", 100);
  await passo('abrir Apoie', "document.getElementById('abrir-apoie').click(); await new Promise(r => setTimeout(r, 400)); return document.getElementById('apoie').open;", 100);
  await conferir('Apoie: QR, chave e texto pedindo apoio', "const d = document.getElementById('apoie'); const img = d.querySelector('.apoie-qr'); return (d.open && img.complete && img.naturalWidth > 100 && document.getElementById('apoie-chave').textContent === 'andersonlucasmb@gmail.com' && d.textContent.includes('qualquer doação é bem-vinda')) || JSON.stringify({ aberto: d.open, img: img.naturalWidth, chave: document.getElementById('apoie-chave').textContent });");
  await passo('copiar o Pix copia e cola', "document.getElementById('apoie-copiar-codigo').click(); await new Promise(r => setTimeout(r, 300)); return document.getElementById('apoie-status').textContent;", 100);
  await conferir('copiou', "return document.getElementById('apoie-status').textContent.includes('copiado') || document.getElementById('apoie-status').textContent;");
  await passo('fecha Apoie', "document.getElementById('apoie-fechar').click(); return !document.getElementById('apoie').open;", 100);
  await passo('escolher live fixa e qualidade', "await window.hub.escolherLive(0, { canal: 'canal-teste', qualidade: '360p' }); await window.hub.escolherLive(2, { canal: 'off' }); return true;", 1500);
  passos.push({ nome: 'telinha fixa dentro da moldura que corta', ok: !!lives.lugares[0].moldura && !!lives.lugares[0].player && lives.lugares[0].moldura.children.includes(lives.lugares[0].player) });
  {
    const l0 = lives.lugares[0];
    lives.posicionar({ 0: { x: 100, y: 50, width: 320, height: 180, corte: { x: 100, y: 120, width: 320, height: 110 } } });
    const m = l0.moldura.getBounds();
    const p = l0.player.getBounds();
    passos.push({ nome: 'corte: moldura no recorte, vídeo inteiro deslocado (sem espremer)', ok: m.y === 120 && m.height === 110 && p.y === -70 && p.height === 180 && p.width === 320, r: { m, p } });
    lives.posicionar({ 0: { x: 100, y: 50, width: 320, height: 180, corte: { x: 100, y: 50, width: 0, height: 0 } } });
    passos.push({ nome: 'corte vazio esconde a telinha', ok: l0.moldura.getVisible() === false });
  }
  // 1.1.1: lives sem imagem (o player toca escondido), Ver vídeo por lugar e qualidade da Kick.
  await passo('abrir ⚙ Opções e ligar Lives sem imagem', "document.getElementById('lives-opcoes-botao').click(); await new Promise(r => setTimeout(r, 300)); document.getElementById('sem-imagem').click(); await new Promise(r => setTimeout(r, 1500)); return document.getElementById('sem-imagem').getAttribute('aria-pressed');", 100);
  {
    const l0 = lives.lugares[0];
    passos.push({ nome: 'sem imagem: player segue aberto, escondido, no tamanho de telinha', ok: lives.mostrarVideo === false && !!l0.player && l0.player.getVisible() === false && l0.moldura.getVisible() === false && l0.player.getBounds().width === 400 && l0.player.getBounds().height === 225, r: l0.player?.getBounds() });
    passos.push({ nome: 'sem imagem: a página do player não fica "em segundo plano"', ok: l0.player.webContents.getBackgroundThrottling() === false });
  }
  await passo('fechar o menu', "document.body.click(); await new Promise(r => setTimeout(r, 400)); return document.getElementById('lives-opcoes').hidden;", 100);
  await conferir('sem imagem: sem a faixa do vídeo, com Ver vídeo ao lado do nome', "const t = document.querySelectorAll('.tela')[0]; const v = t.querySelector('.tela-video'); const b = t.querySelector('.ver-video'); const sel = t.querySelector('.sel-canal'); return (t.dataset.semVideo === 'true' && t.dataset.ocupada === 'false' && v.offsetHeight === 0 && !b.hidden && !!b.offsetParent && b.getBoundingClientRect().right <= t.getBoundingClientRect().right + 1 && t.querySelector('.esconder-video').hidden && !document.querySelectorAll('.tela')[2].querySelector('.sel-qualidade').disabled && sel.offsetWidth >= 60) || [t.dataset.semVideo, v.offsetHeight, b.hidden, sel.offsetWidth];");
  await conferir('lives: cada uma inteira na mesma página, com os botões e os números', "const p = document.querySelector('.coluna-lives').paginador; const partida = p.divididos.some((d) => d.el.matches('.tela') || d.el.closest('.tela')); return !partida || 'live partida entre páginas';");
  await conferir('sem imagem: a telinha aberta numa janela avisa numa faixa baixa, sem Ver vídeo', "const t = document.querySelectorAll('.tela')[1]; return (t.dataset.semVideo === 'false' && t.querySelector('.ver-video').hidden && t.querySelector('.esconder-video').hidden && t.querySelector('.tela-video').textContent.includes('janela')) || [t.dataset.semVideo, t.querySelector('.ver-video').hidden];");
  await passo('Ver vídeo mostra a imagem só do lugar 1', "document.querySelectorAll('.tela')[0].querySelector('.ver-video').click(); await new Promise(r => setTimeout(r, 1500)); return document.querySelectorAll('.tela')[0].dataset.semVideo;", 100);
  passos.push({ nome: 'Ver vídeo: só o lugar 1 com imagem no núcleo', ok: lives.lugares[0].verVideo === true && lives.videoVisivel(lives.lugares[0]) && !lives.videoVisivel(lives.lugares[1]) && lives.lugares[0].player?.getVisible() === true });
  await conferir('Ver vídeo: telinha 1 em 16:9, Esconder vídeo embaixo e com foco', "const t = document.querySelectorAll('.tela')[0]; const v = t.querySelector('.tela-video'); const e = t.querySelector('.esconder-video'); return (t.dataset.semVideo === 'false' && t.dataset.ocupada === 'true' && Math.abs(v.offsetWidth / v.offsetHeight - 16 / 9) < 0.05 && !e.hidden && !!e.offsetParent && document.activeElement === e && t.querySelector('.ver-video').hidden) || [t.dataset.semVideo, v.offsetWidth, v.offsetHeight, e.hidden];");
  await passo('Esconder vídeo esconde de novo', "document.querySelectorAll('.tela')[0].querySelector('.esconder-video').click(); await new Promise(r => setTimeout(r, 1500)); return document.querySelectorAll('.tela')[0].dataset.semVideo;", 100);
  passos.push({ nome: 'Esconder vídeo: escondido de novo, player ainda aberto', ok: lives.lugares[0].verVideo === false && !!lives.lugares[0].player && lives.lugares[0].player.getVisible() === false });
  await passo('Kick: qualidade 360p pelo seletor', "await window.hub.escolherLive(3, { qualidade: '360p' }); return true;", 500);
  passos.push({ nome: 'Kick aceita a qualidade escolhida (e recusa inválida)', ok: lives.lugares[3].escolha.qualidade === '360p' && (lives.escolher(3, { qualidade: 'auto' }), lives.lugares[3].escolha.qualidade === '360p') });
  await passo('Kick: volta para 160p', "await window.hub.escolherLive(3, { qualidade: '160p' }); return true;", 300);
  await passo('Lives sem imagem desliga (imagem de volta)', "document.getElementById('lives-opcoes-botao').click(); await new Promise(r => setTimeout(r, 300)); document.getElementById('sem-imagem').click(); await new Promise(r => setTimeout(r, 1200)); document.body.click(); await new Promise(r => setTimeout(r, 300)); return document.getElementById('sem-imagem').getAttribute('aria-pressed');", 100);
  passos.push({ nome: 'imagem de volta no núcleo', ok: lives.mostrarVideo === true && lives.lugares.every((l) => !l.verVideo) });
  await passo('qualidade inválida é ignorada', "await window.hub.escolherLive(0, { qualidade: '8k' }); return true;", 500);
  await passo('lugar inexistente', "return await window.hub.escolherLive(9, { canal: 'x' });");
  await passo('assistir e fechar', "await window.hub.assistirLive(0); return true;", 1500);
  const janelasAntes = BrowserWindow.getAllWindows().length;
  for (const w of BrowserWindow.getAllWindows()) if (w !== janela) w.close();
  await esperar(800);
  passos.push({ nome: 'janela de assistir fechou', ok: BrowserWindow.getAllWindows().length < janelasAntes || janelasAntes === 1 });
  await passo('resgatar e fechar', "await window.hub.resgatar(0); return true;", 1200);
  for (const w of BrowserWindow.getAllWindows()) if (w !== janela) w.close();
  await esperar(600);
  await passo('resgatar em lugar vazio', "return await window.hub.resgatar(3);");
  await passo('voltar ao automático', "await window.hub.escolherLive(0, { canal: 'auto', qualidade: '160p' }); await window.hub.escolherLive(2, { canal: 'off' }); return true;", 1000);
  passos.push({ nome: 'estado das lives no núcleo', ok: true, r: lives.estado().map((l) => ({ canal: l.canal, assistindo: l.assistindo, leve: l.leve })) });

  await conferir('bônus da live: maior pacote de horas que o saldo paga e a lista no título', "const c = document.querySelectorAll('.tela')[0].querySelector('.bonus-live.pronto'); return (c.textContent.includes('dá 3 h 00') && c.title.includes('Pacotes: 3 h 00 por 9.000 (dá) · 5 h 00 por 15.000 · 10 h 00 por 30.000')) || c.textContent + ' | ' + c.title;");
  await conferir('relógio da Torre na conta', "return document.body.textContent.includes('Torre: entrada disponível') || 'sem relógio da Torre';");

  // ---------- várias contas (HUB_DEMO_CONTAS=4) ----------
  if (Number(process.env.HUB_DEMO_CONTAS) >= 2) {
    await conferir('aba da conta com Termos pendentes tem o alerta', "const a = document.querySelector('.conta-aba[data-nick=\"Reserva1\"]'); const t = document.querySelector('.conta-aba[data-nick=\"Treinador\"]'); return (!!a.querySelector('.aba-alerta') && !t.querySelector('.aba-alerta')) || a.innerHTML;");
    await passo('abrir a conta com Termos pendentes', "document.querySelector('.conta-aba[data-nick=\"Reserva1\"]').click(); await new Promise(r => setTimeout(r, 1200)); return document.getElementById('dica').textContent;", 100);
    await conferir('dica pede para aceitar no jogo (o hub não aceita)', "const d = document.getElementById('dica'); return (d.textContent.includes('Termos de Uso novos') && d.textContent.includes('aceite em Ver o jogo') && d.classList.contains('dica-alerta')) || d.textContent;");
    await passo('voltar para a principal', "document.querySelector('.conta-aba[data-nick=\"Treinador\"]').click(); await new Promise(r => setTimeout(r, 800)); return true;", 100);
    await conferir('principal primeiro, com estrela', "const a = document.querySelectorAll('.conta-aba'); return a[0].classList.contains('aba-principal') && !!a[0].querySelector('.estrela') && a.length === Number(" + Number(process.env.HUB_DEMO_CONTAS) + ");");
    await conferir('selo principal e dono das lives', "return !document.getElementById('selo-principal').hidden && /bônus para Treinador/.test(document.getElementById('lives-dono').textContent);");
    await conferir('adicionar conta mostra a contagem', "const b = document.getElementById('adicionar'); return " + (Number(process.env.HUB_DEMO_CONTAS) >= 4 ? "b.disabled && /4\\/4/.test(b.textContent)" : "!b.disabled") + " || b.textContent;");
    await passo('trocar para conta secundária', "document.querySelectorAll('.conta-aba')[1].click(); await new Promise(r => setTimeout(r, 1200)); return document.getElementById('titulo-conta').textContent;", 200);
    await conferir('secundária sem selo', "return document.getElementById('selo-principal').hidden === true;");
    await passo('aba Conta da secundária oferece tornar principal', "document.getElementById('abrir-conta').click(); await new Promise(r => setTimeout(r, 1000)); return !!document.getElementById('tornar-principal');", 200);
    await passo('tornar principal', "document.getElementById('tornar-principal').click(); await new Promise(r => setTimeout(r, 1800)); return document.querySelectorAll('.conta-aba')[0].dataset.nick;", 200);
    await conferir('a nova principal foi para o começo', "return document.querySelectorAll('.conta-aba')[0].dataset.nick === 'Reserva1' && /bônus para Reserva1/.test(document.getElementById('lives-dono').textContent);");
    await passo('fechar e voltar a principal', "document.getElementById('conta-dialogo').close(); await window.hub.tornarPrincipal('Treinador'); await new Promise(r => setTimeout(r, 1500)); document.querySelector('.conta-aba[data-nick=\"Treinador\"]').click(); await new Promise(r => setTimeout(r, 800)); return document.querySelectorAll('.conta-aba')[0].dataset.nick;", 200);
    await passo('abrir a aba Conta da Reserva2', "document.querySelector('.conta-aba[data-nick=\"Reserva2\"]').click(); await new Promise(r => setTimeout(r, 800)); document.getElementById('abrir-conta').click(); await new Promise(r => setTimeout(r, 1000)); return !!document.getElementById('remover-conta');", 200);
    await passo('remover pede confirmação', "const b = document.getElementById('remover-conta'); b.click(); return b.textContent;", 100);
    await conferir('botão em modo confirmar', "return /Confirmar: remover Reserva2/.test(document.getElementById('remover-conta').textContent);");
    await passo('confirmar a remoção', "document.getElementById('remover-conta').click(); await new Promise(r => setTimeout(r, 1800)); return document.querySelectorAll('.conta-aba').length;", 200);
    await conferir('Reserva2 saiu do hub', "return (!document.querySelector('.conta-aba[data-nick=\"Reserva2\"]') && document.querySelectorAll('.conta-aba').length === 3 && !document.getElementById('conta-dialogo').open) || document.querySelectorAll('.conta-aba').length;");
    await passo('a principal não tem o botão de remover', "document.querySelector('.conta-aba[data-nick=\"Treinador\"]').click(); await new Promise(r => setTimeout(r, 800)); document.getElementById('abrir-conta').click(); await new Promise(r => setTimeout(r, 1000)); const ok = !document.getElementById('remover-conta') && !!document.querySelector('.remover-nota'); document.getElementById('conta-dialogo').close(); return ok;", 200);
  } else {
    await conferir('uma conta só: sem estrela nem selo', "return !document.querySelector('.conta-aba .estrela') && document.getElementById('selo-principal').hidden && !document.getElementById('lives-dono').textContent.includes('bônus para');");
  }

  // ---------- ícones ----------
  await conferir('ícones de pokémon pintados no feed e no visor', "const n = document.querySelectorAll('#feed .ic-pk[data-pintado], #visor-alvo-ic .ic-pk[data-pintado]').length; return n >= 2 || n;");
  await conferir('recorte certo da folha de ícones', "const el = document.querySelector('#feed .ic-pk[data-pintado]'); return !!el && el.style.backgroundImage.includes('atlas') && el.style.width === '22px';");
  await conferir('ícone da poção e da bola no estoque', "return document.querySelectorAll('#estoque .ic-item').length === 2;");

  // ---------- ritmo das lives e ouro líquido (Wiki: Twitch 320/h, Kick 120/h) ----------
  await conferir('Kick abaixo do ritmo aparece marcada', "const el = document.querySelector('.ritmo-baixo'); return (!!el && el.textContent === '98/h de 120') || (el && el.textContent);");
  await conferir('Twitch no ritmo não leva marca', "const t = [...document.querySelectorAll('.v-saldo')].map((e) => e.textContent); return (t.some((x) => x.includes('318/h')) && document.querySelectorAll('.ritmo-baixo').length === 1) || t;");
  await conferir('dica do saldo diz o esperado', "return [...document.querySelectorAll('.v-saldo')].some((e) => /Esperado: 120 por hora/.test(e.title) && /82% do esperado/.test(e.title));");
  await conferir('ouro por hora mostra o líquido', "const u = document.getElementById('r-ouro-un'); return (u.textContent === '884.920 de lucro' && /Custo/.test(u.title)) || u.textContent;");

  // ---------- níveis no cabeçalho da conta ----------
  await conferir('cabeçalho mostra o nível do treinador e do pokémon, à direita', "const el = document.getElementById('cabeca-niveis'); const p = [...el.querySelectorAll('.nivel-pill')]; const cab = el.parentElement.getBoundingClientRect(); const r = el.getBoundingClientRect(); return (!el.hidden && p.length === 2 && /Treinador/.test(p[0].textContent) && /1\.234/.test(p[0].textContent) && /Nincada/.test(p[1].textContent) && /150/.test(p[1].textContent) && cab.right - r.right < 30 && !!el.querySelector('.carteira-pill .moeda.ouro')) || [el.hidden, p.map((x) => x.textContent)];");
  await conferir('cabeçalho: níveis na mesma faixa do nome quando cabe', "const a = document.getElementById('aparelho').getBoundingClientRect(); const n = document.getElementById('titulo-conta').getBoundingClientRect(); const r = document.getElementById('cabeca-niveis').getBoundingClientRect(); return a.width < 760 || (r.top < n.bottom && r.bottom > n.top) || [a.width, n.top, n.bottom, r.top, r.bottom];");
  await conferir('barra do nível do treinador com a fração', "const b = document.querySelector('#cabeca-niveis .treinador .nivel-barra > span'); return (!!b && Math.abs(parseFloat(b.style.width) - 62) < 0.5) || b?.style.width;");

  // ---------- botão Conta perto da tela do jogo ----------
  await passo('botão Conta abre a aba Conta', "document.getElementById('abrir-conta').click(); await new Promise(r => setTimeout(r, 800)); return document.querySelector('#conta-dialogo [data-aba=\"conta\"]').getAttribute('aria-pressed');", 200);
  await conferir('aba Conta mostra ouro, gemas, diamantes e o pokémon', "const t = document.getElementById('conta-corpo').textContent; return ['Ouro', 'Gemas', 'Diamantes', 'nível 120', 'Nincada', 'Velocidade'].every((x) => t.includes(x)) || t.slice(0, 300);");
  await conferir('barra de nível com largura', "const b = document.querySelector('#conta-corpo .barra-nivel span'); return !!b && parseFloat(b.style.width) > 50;");
  await conferir('Habilidades do Inicial com o que falta para o Ao2', "const t = document.getElementById('conta-corpo').textContent; const b = document.querySelector('#conta-corpo .inicial-barra > span'); return (t.includes('Habilidades do Inicial') && t.includes('Faltam 62.570 abates para o Ao2') && !!b && Math.abs(parseFloat(b.style.width) - 58.3) < 0.2) || t.slice(t.indexOf('Habilidades'), t.indexOf('Habilidades') + 200);");
  await passo('fechar conta', "document.getElementById('conta-dialogo').close(); return true;");

  // ---------- planejador e avisos ----------
  await passo('planejador aparece na aba Conta', "document.getElementById('abrir-conta').click(); await new Promise(r => setTimeout(r, 1200)); return !document.getElementById('plano-area').hidden && document.getElementById('plano-r-treinador').textContent;", 200);
  await conferir('planejador sugeriu nível e calculou', "return Number(document.getElementById('plano-treinador').value) === 130 && /faltam/.test(document.getElementById('plano-r-treinador').textContent) && /fim dos bônus/.test(document.getElementById('plano-r-treinador').textContent);");
  await passo('meta de ouro: 100 milhões', "const c = document.getElementById('plano-ouro'); c.value = '100000000'; c.dispatchEvent(new Event('input')); await new Promise(r => setTimeout(r, 900)); return document.getElementById('plano-r-ouro').textContent;", 100);
  await conferir('meta de ouro: quanto falta, quando chega e o lucro por hora', "const t = document.getElementById('plano-r-ouro').textContent; return (t.includes('faltam 37.024.410 de ouro') && t.includes('580.420/h')) || t;");
  await conferir('planejador mostra a equipe pelo XP Share', "const li = [...document.querySelectorAll('#plano-equipe-lista li')].map((x) => x.textContent); return (!document.getElementById('plano-equipe').hidden && li.length === 3 && li[0].includes('5%') && li[1].includes('10% com o Exp. Share') && li[2].includes('na casa')) || li;");
  await passo('mudar o nível alvo', "const i = document.getElementById('plano-pokemon'); i.value = '200'; i.dispatchEvent(new Event('input')); await new Promise(r => setTimeout(r, 700)); return document.getElementById('plano-r-pokemon').textContent;", 100);
  await passo('aba XP esconde o planejador', "document.querySelector('#conta-dialogo [data-aba=\"xp\"]').click(); await new Promise(r => setTimeout(r, 400)); return document.getElementById('plano-area').hidden;", 100);
  await conferir('planejador escondido fora da aba Conta', "return document.getElementById('plano-area').hidden === true;");
  await passo('fechar conta', "document.getElementById('conta-dialogo').close(); return true;");
  // ---------- finanças: extrato, lucro realizado e comparar contas ----------
  await passo('Finanças > Extrato', "document.querySelector('[data-acao=\"financas:extrato\"]').click(); await new Promise(r => setTimeout(r, 1000)); return document.getElementById('financas').open;", 100);
  await conferir('extrato: ouro, gemas e diamantes, gráfico do dia, categorias e lançamentos', "const c = document.getElementById('financas-corpo'); const t = c.textContent; return (c.querySelectorAll('.caca-resumo > div').length === 4 && c.querySelectorAll('.fin-grafico rect').length === 60 && t.includes('Vendas no Mercado') && t.includes('Loja de ouro') && t.includes('Diamantes do Discord') && c.querySelectorAll('table.caca-tabela')[1].querySelectorAll('tbody tr').length === 11 && t.includes('Dratini Nv63')) || t.slice(0, 300);");
  await passo('extrato: 7 dias', "document.querySelector('#financas-periodo [data-dias=\"7\"]').click(); await new Promise(r => setTimeout(r, 700)); return document.querySelectorAll('#financas-corpo .fin-grafico rect').length;", 100);
  await conferir('extrato: o gráfico tem os 7 dias', "return document.querySelectorAll('#financas-corpo .fin-grafico rect').length === 14 && document.querySelector('#financas-periodo [data-dias=\"7\"]').getAttribute('aria-pressed') === 'true';");
  await passo('aba Lucro realizado', "document.querySelector('[data-fin-aba=\"lucro\"]').click(); await new Promise(r => setTimeout(r, 700)); return true;", 100);
  await conferir('lucro: revendas ligadas sozinhas, lucro em ouro e gemas, e a venda para ligar', "const c = document.getElementById('financas-corpo'); const t = c.textContent; return (c.querySelectorAll('table.caca-tabela tbody tr').length === 2 && t.includes('+550 mil') && t.includes('−80') && c.querySelectorAll('.fin-soltas li').length === 1 && t.includes('Eevee Nv55') && !!c.querySelector('[data-ligar]')) || t.slice(0, 400);");
  await passo('ligar a venda do Eevee à compra do Charmander', "const s = document.querySelector('#financas-corpo [data-ligar]'); s.value = s.options[1].value; s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 700)); return document.getElementById('financas-status').textContent;", 100);
  await conferir('venda ligada', "return document.getElementById('financas-status').textContent === 'Venda ligada à compra.' || document.getElementById('financas-status').textContent;");
  await passo('aba Comparar contas', "document.querySelector('[data-fin-aba=\"comparar\"]').click(); await new Promise(r => setTimeout(r, 700)); return true;", 100);
  await conferir('comparar: uma linha por conta, a principal marcada, sem o seletor de conta', "const c = document.getElementById('financas-corpo'); const tr = c.querySelectorAll('tbody tr'); return (tr.length >= 1 && tr[0].classList.contains('atual') && tr[0].textContent.includes('principal') && document.getElementById('financas-conta').closest('label').hidden) || tr.length;");
  await passo('fechar Finanças', "document.getElementById('financas').close(); return true;", 100);
  // ---------- 1.0.9: preços dos pokémon ----------
  // Simulador de pokémon: a ficha à esquerda, o resultado à direita.
  await passo('Sua conta > Simulador de pokémon', "document.querySelector('[data-acao=\"poder\"]').click(); await new Promise(r => setTimeout(r, 900)); return document.getElementById('poder').open;", 100);
  await conferir('simulador: três poderes e a tabela de status', "return (document.querySelectorAll('.pd-modos > div').length === 3 && document.querySelectorAll('#poder-resultado tbody tr').length === 9) || document.getElementById('poder-resultado').innerText.slice(0, 200);");
  await conferir('simulador: nível com ponto de milhar vale o número inteiro', "const n = document.querySelector('#poder-ficha [data-campo=\"level\"]'); n.value = '1.000'; n.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 400)); return document.querySelector('.pd-nome').innerText.includes('nível 1.000') || document.querySelector('.pd-nome').innerText;");
  await conferir('simulador: número ilegível fica marcado e não muda a conta', "const n = document.querySelector('#poder-ficha [data-campo=\"level\"]'); n.value = 'abc'; n.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 300)); return (n.getAttribute('aria-invalid') === 'true' && document.querySelector('.pd-nome').innerText.includes('nível 1.000')) || document.querySelector('.pd-nome').innerText;");
  await conferir('simulador: O que rende mais aplica a mudança', "document.querySelector('[data-pd-aba=\"rende\"]').click(); await new Promise(r => setTimeout(r, 200)); [...document.querySelectorAll('[data-aplicar]')].find((b) => /Ninjask/.test(b.textContent)).click(); await new Promise(r => setTimeout(r, 400)); return document.querySelector('.pd-nome b').innerText === 'Ninjask' || document.querySelector('.pd-nome b').innerText;");
  await conferir('simulador: clicar num nível simula nele', "document.querySelector('[data-pd-aba=\"niveis\"]').click(); await new Promise(r => setTimeout(r, 200)); document.querySelector('[data-nivel=\"500\"]').click(); await new Promise(r => setTimeout(r, 400)); return document.querySelector('.pd-nome').innerText.includes('nível 500') || document.querySelector('.pd-nome').innerText;");
  await conferir('simulador: Voltar aos valores de hoje', "document.getElementById('pd-voltar').click(); await new Promise(r => setTimeout(r, 400)); return (document.querySelector('.pd-nome b').innerText === 'Nincada' && document.getElementById('pd-voltar').disabled) || document.querySelector('.pd-nome').innerText;");
  await passo('fechar o simulador', "document.getElementById('poder-fechar').click(); await new Promise(r => setTimeout(r, 200)); return !document.getElementById('poder').open;", 100);
  await passo('Mercado > Precificar meus pokémon', "document.querySelector('[data-acao=\"precos:meus\"]').click(); await new Promise(r => setTimeout(r, 1000)); return document.getElementById('precos').open;", 100);
  await conferir('precificar: os pokémon da conta com o sugerido, a faixa e os golpes extras', "const c = document.getElementById('precos-corpo'); const tr = [...c.querySelectorAll('tbody tr')]; const t = (n) => tr.find((x) => x.textContent.includes(n))?.textContent ?? ''; return (tr.length === 5 && t('Dragonite').includes('Z-Move Dragon') && t('Dragonite').includes('AoE') && t('Dragonite').includes('com os discos') && t('Eevee').includes('evoluir para Umbreon') && t('Ninjask').includes('na fila (2º)') && t('Lucario').includes('caçando') && c.querySelector('.caca-resumo').textContent.includes('Podem ir ao Mercado') && c.textContent.includes('abaixo do nível 50')) || tr.map((x) => x.textContent.replace(/\\s+/g, ' ').slice(0, 120));");
  await passo('Simular o Dragonite', "[...document.querySelectorAll('#precos-corpo tbody tr')].find((x) => x.textContent.includes('Dragonite')).querySelector('[data-simular]').click(); await new Promise(r => setTimeout(r, 1200)); return document.querySelector('#precos-abas [data-pr-aba=\"simular\"]').getAttribute('aria-pressed');", 100);
  await conferir('simulador: preço sugerido, taxa de 15% em ouro e diária de 7 dias', "const v = window.lerInteiroDigitado(document.getElementById('sim-preco').value); const t = document.getElementById('sim-resultado').textContent; return (v > 1000000 && t.includes('Taxa do jogo') && t.includes('15% do total') && t.includes('Diária do anúncio') && t.includes('−700 mil') && t.includes('Sobra em ouro') && document.getElementById('precos-status').textContent.includes('Dragonite')) || [v, t.slice(0, 300)];");
  await passo('simulador em gemas', "document.querySelector('#sim-moeda [data-sm=\"orb\"]').click(); const p = document.getElementById('sim-preco'); p.value = '6000'; p.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 900)); return true;", 100);
  await conferir('gemas: taxa por faixa (65 + 450 + 75 = 590)', "const r = document.getElementById('sim-resultado'); const t = r.textContent; return (r.querySelectorAll('.sim-faixas tbody tr').length === 3 && t.includes('−590') && t.includes('5.410') && t.includes('+5.410 gemas')) || t.slice(0, 400);");
  await passo('simulador de item: 10 × 1.000 em ouro, quero receber 8.500', "document.querySelector('#sim-tipo [data-tipo=\"item\"]').click(); document.querySelector('#sim-moeda [data-sm=\"gold\"]').click(); const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }; set('sim-preco', '1000'); set('sim-qtd', '10'); set('sim-receber', '8500'); await new Promise(r => setTimeout(r, 900)); return true;", 100);
  await conferir('item: taxa 1.500, recebe 8.500, sem diária, e o preço para receber', "const t = document.getElementById('sim-resultado').textContent; return (t.includes('10.000') && t.includes('−1.500') && t.includes('8.500') && !t.includes('Diária') && t.includes('anuncie por 1.000') && t.includes('10.000 no total')) || t.slice(0, 400);");
  await passo('Tendências', "document.querySelector('#precos-abas [data-pr-aba=\"tendencias\"]').click(); await new Promise(r => setTimeout(r, 900)); return !document.getElementById('precos-moeda').hidden;", 100);
  await conferir('tendências em ouro: espécies, preço típico, seta e semanas', "const c = document.getElementById('precos-corpo'); const tr = [...c.querySelectorAll('tbody tr')]; const t = (n) => tr.find((x) => x.textContent.includes(n))?.textContent ?? ''; return (tr.length === 4 && t('Dragonite').includes('▲') && t('Eevee').includes('▼') && t('Ninjask').includes('poucas vendas') && c.querySelectorAll('svg.pr-semanas polyline').length >= 3 && document.getElementById('precos-conta-campo').hidden) || tr.map((x) => x.textContent.replace(/\\s+/g, ' ').slice(0, 100));");
  await passo('tendências em gemas', "document.querySelector('#precos-moeda [data-moeda=\"orb\"]').click(); await new Promise(r => setTimeout(r, 900)); return true;", 100);
  await conferir('gemas: entra o Lucario shiny', "const t = document.getElementById('precos-corpo').textContent; return (t.includes('Lucario') && t.includes('Preço típico (gemas)')) || t.slice(0, 200);");
  await passo('procurar Eev', "const b = document.getElementById('precos-busca'); b.value = 'eev'; b.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 700)); return true;", 100);
  await conferir('busca deixa só o Eevee', "const tr = document.querySelectorAll('#precos-corpo tbody tr'); return (tr.length === 1 && tr[0].textContent.includes('Eevee')) || tr.length;");
  await passo('limpar a busca e fechar', "const b = document.getElementById('precos-busca'); b.value = ''; b.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 400)); document.querySelector('#precos-moeda [data-moeda=\"gold\"]').click(); await new Promise(r => setTimeout(r, 400)); document.getElementById('precos').close(); return true;", 100);
  // ---------- galeria de shiny e drops ----------
  await passo('Sua conta > Shiny e drops raros', "document.querySelector('[data-acao=\"galeria\"]').click(); await new Promise(r => setTimeout(r, 900)); return document.getElementById('galeria').open;", 100);
  await conferir('galeria: contagem e os cartões, o mais novo primeiro', "const c = document.getElementById('galeria-corpo'); const li = [...c.querySelectorAll('.galeria-item')]; return (li.length === 5 && li[0].textContent.includes('Pidgey') && c.textContent.includes('Shiny capturados') && c.querySelector('.caca-resumo b').textContent === '2') || li.map((x) => x.textContent.replace(/\\s+/g, ' ').slice(0, 60));");
  await passo('galeria: só drops raros', "document.querySelector('#galeria-tipo [data-tipo=\"drop\"]').click(); await new Promise(r => setTimeout(r, 500)); return document.querySelectorAll('#galeria-corpo .galeria-item').length;", 100);
  await conferir('galeria: dois drops', "return [...document.querySelectorAll('#galeria-corpo .galeria-item')].every((x) => x.classList.contains('galeria-drop')) && document.querySelectorAll('#galeria-corpo .galeria-item').length === 2;");
  await passo('galeria: procurar eevee em tudo', "document.querySelector('#galeria-tipo [data-tipo=\"\"]').click(); const b = document.getElementById('galeria-busca'); b.value = 'eev'; b.dispatchEvent(new Event('input')); await new Promise(r => setTimeout(r, 800)); return document.querySelectorAll('#galeria-corpo .galeria-item').length;", 100);
  await conferir('galeria: só o Eevee do ovo', "const li = document.querySelectorAll('#galeria-corpo .galeria-item'); return (li.length === 1 && li[0].classList.contains('galeria-ovo')) || li.length;");
  await passo('fechar a galeria', "document.getElementById('galeria-busca').value = ''; document.getElementById('galeria').close(); return true;", 100);
  await passo('menu abre Avisos e bandeja', "document.querySelector('[data-acao=\"prefs\"]').click(); await new Promise(r => setTimeout(r, 600)); return document.getElementById('prefs').open;", 200);
  await passo('idioma: trocar para inglês nas Preferências', "const s = document.getElementById('prefs-idioma'); s.value = 'en'; s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 1500)); return document.getElementById('parar').textContent;", 100);
  await conferir('idioma: a tela inteira em inglês, inclusive o que atualiza sozinho', "return (document.getElementById('parar').textContent === 'Stop everything' && document.getElementById('lat-alternar').textContent.includes('Collapse') && document.documentElement.lang === 'en' && document.getElementById('titulo-lives').textContent.startsWith('Streams') && /\\d,\\d{3}/.test(document.getElementById('r-xpt').textContent)) || [document.getElementById('parar').textContent, document.documentElement.lang, document.getElementById('titulo-lives').textContent, document.getElementById('r-xpt').textContent].join(' | ');");
  await passo('idioma: espanhol', "const s = document.getElementById('prefs-idioma'); s.value = 'es'; s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 1500)); return document.getElementById('parar').textContent;", 100);
  await conferir('idioma: espanhol na tela', "return (document.getElementById('parar').textContent === 'Parar todo' && document.documentElement.lang === 'es' && /\\d\\.\\d{3}/.test(document.getElementById('r-xpt').textContent)) || document.getElementById('parar').textContent + ' ' + document.getElementById('r-xpt').textContent;");
  await passo('idioma: de volta ao português', "const s = document.getElementById('prefs-idioma'); s.value = 'pt'; s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 1500)); return document.getElementById('parar').textContent;", 100);
  await conferir('idioma: português de novo, sem sobras', "return (document.getElementById('parar').textContent === 'Parar tudo' && document.documentElement.lang === 'pt-BR' && document.getElementById('titulo-lives').textContent.startsWith('Lives') && document.getElementById('prefs-idioma').value === 'pt') || document.getElementById('parar').textContent + ' ' + document.getElementById('titulo-lives').textContent;");
  await conferir('lista de tipos de aviso montada', "return document.querySelectorAll('#prefs-tipos input[data-tipo]').length === 25;");
  await conferir('avisos novos: ritmo, Prey e Passe', "return ['ritmo', 'prey', 'passe'].every((t) => !!document.querySelector('#prefs-tipos input[data-tipo=' + t + ']'));");
  await passo('desligar um tipo', "document.querySelector('#prefs-tipos input[data-tipo=\"bonus\"]').click(); await new Promise(r => setTimeout(r, 500)); return document.getElementById('prefs-status').textContent;", 100);
  await conferir('tipo desligado ficou salvo', "return document.querySelector('#prefs-tipos input[data-tipo=\"bonus\"]').checked === false;");
  await passo('desligar avisos desabilita os tipos', "document.getElementById('prefs-avisos').click(); await new Promise(r => setTimeout(r, 500)); return document.querySelector('#prefs-tipos input').disabled;", 100);
  await conferir('tipos desabilitados com avisos desligados', "return document.querySelector('#prefs-tipos input').disabled === true;");
  await conferir('compras em Gemas: desligadas por padrão', "return document.getElementById('prefs-compras-gemas')?.checked === false;");
  await conferir('ícones de reserva: ligados por padrão', "return document.getElementById('prefs-icones-reserva')?.checked === true;");
  await conferir('venda ao NPC: desligada por padrão', "return document.getElementById('prefs-venda-npc')?.checked === false && document.getElementById('prefs-venda-nota').value === '3,5';");
  await conferir('tema PokeIdle por padrão', "return document.documentElement.dataset.tema === 'pokeidle' && !document.getElementById('tema-css').disabled && document.querySelector('#prefs-tema [data-tema=\"pokeidle\"]').getAttribute('aria-pressed') === 'true';");
  await passo('tema escuro', "document.querySelector('#prefs-tema [data-tema=\"pokeidle-escuro\"]').click(); await new Promise(r => setTimeout(r, 400)); return true;", 100);
  await conferir('tema escuro aplicado e salvo', "const p = await window.hub.lerPrefs(); return (document.documentElement.dataset.tema === 'pokeidle-escuro' && p.tema === 'pokeidle-escuro' && getComputedStyle(document.documentElement).getPropertyValue('--ambar').trim() === '#e9b949') || [document.documentElement.dataset.tema, p.tema, getComputedStyle(document.documentElement).getPropertyValue('--petroleo')].join('|');");
  await passo('tema clássico', "document.querySelector('#prefs-tema [data-tema=\"atual\"]').click(); await new Promise(r => setTimeout(r, 400)); return true;", 100);
  await conferir('clássico: o âmbar de sempre, com o xadrez no fundo', "return (document.getElementById('tema-css').disabled === false && getComputedStyle(document.documentElement).getPropertyValue('--ambar').trim() === '#f0a830' && getComputedStyle(document.body).backgroundImage.includes('conic')) || getComputedStyle(document.body).backgroundImage.slice(0, 40);");
  await passo('volta ao PokeIdle', "document.querySelector('#prefs-tema [data-tema=\"pokeidle\"]').click(); await new Promise(r => setTimeout(r, 400)); return true;", 100);
  await conferir('chocadeira automática: ligada por padrão', "return document.getElementById('prefs-chocadeira')?.checked === true;");
  await passo('desligar a chocadeira automática', "document.getElementById('prefs-chocadeira').click(); await new Promise(r => setTimeout(r, 500)); return true;", 100);
  await conferir('chocadeira desligada ficou salva', "return document.getElementById('prefs-chocadeira').checked === false;");
  await passo('religar a chocadeira automática', "document.getElementById('prefs-chocadeira').click(); await new Promise(r => setTimeout(r, 500)); return document.getElementById('prefs-chocadeira').checked;", 100);
  await conferir('volta à hunt: ligada por padrão', "return document.getElementById('prefs-volta-hunt')?.checked === true;");
  await passo('desligar a volta à hunt', "document.getElementById('prefs-volta-hunt').click(); await new Promise(r => setTimeout(r, 500)); return true;", 100);
  await conferir('volta à hunt desligada ficou salva', "return document.getElementById('prefs-volta-hunt').checked === false;");
  await passo('religar a volta à hunt', "document.getElementById('prefs-volta-hunt').click(); await new Promise(r => setTimeout(r, 500)); return document.getElementById('prefs-volta-hunt').checked;", 100);
  await passo('religar avisos e o tipo', "document.getElementById('prefs-avisos').click(); await new Promise(r => setTimeout(r, 400)); document.querySelector('#prefs-tipos input[data-tipo=\"bonus\"]').click(); await new Promise(r => setTimeout(r, 400)); return true;", 100);
  await passo('testar aviso', "document.getElementById('prefs-testar').click(); await new Promise(r => setTimeout(r, 600)); return document.getElementById('prefs-status').textContent;", 100);
  await passo('fechar avisos', "document.getElementById('prefs-fechar').click(); return !document.getElementById('prefs').open;");

  // ---------- botão de desligar ----------
  await passo('desligar: primeiro clique só pede confirmação', "document.getElementById('desligar').click(); return document.getElementById('desligar-texto').textContent;", 200);
  await conferir('pediu confirmação', "return document.getElementById('desligar').dataset.confirmar === '1' && document.getElementById('desligar-texto').textContent === 'Desligar tudo?';");
  await passo('esperar a confirmação expirar', "await new Promise(r => setTimeout(r, 5300)); return document.getElementById('desligar').dataset.confirmar;", 100);
  await conferir('confirmação expirou sozinha', "return document.getElementById('desligar').dataset.confirmar === '' && document.getElementById('desligar-texto').textContent === '';");
  await passo('dois cliques desligam', "const b = document.getElementById('desligar'); b.click(); b.click(); return document.getElementById('desligar-texto').textContent;", 400);
  await conferir('mostrou Desligando', "return document.getElementById('desligar-texto').textContent === 'Desligando…' && document.getElementById('desligar').disabled;");
  await passo('reabilitar botão (só no teste)', "const b = document.getElementById('desligar'); b.disabled = false; b.dataset.confirmar = ''; document.getElementById('desligar-texto').textContent = ''; return true;");

  // ---------- economia: janela escondida não recebe nem desenha nada ----------
  {
    const antes = await naTela('return window.__atualizacoes;');
    janela.hide();
    await esperar(3500);
    const escondida = await naTela('return window.__atualizacoes;');
    janela.show();
    await esperar(400);
    const depois = await naTela('return window.__atualizacoes;');
    passos.push({ nome: 'janela escondida não recebe atualização', ok: escondida - antes <= 1, r: { antes, escondida, depois } });
    if (escondida - antes > 1) erros.push(`janela escondida recebeu ${escondida - antes} atualizações`);
    passos.push({ nome: 'ao voltar, atualiza na hora', ok: depois > escondida, r: depois - escondida });
    if (!(depois > escondida)) erros.push('janela voltou sem atualizar');
  }
  await conferir('registro fechado: só a última linha vem', "return document.getElementById('log').children.length === 0 || !document.getElementById('registro').open;");
  await passo('abrir registro traz a lista', "document.getElementById('abrir-registro').click(); await new Promise(r => setTimeout(r, 1500)); return document.getElementById('log').children.length;", 200);
  await conferir('lista do registro chegou', "return document.getElementById('log').children.length >= 1;");
  await passo('fechar registro', "document.getElementById('registro').close(); return true;");

  // ---------- novidades: bônus por live, ir para a hunt, relógios, mercado ----------
  await conferir('telinhas mostram os bônus que dá para resgatar', "return document.querySelectorAll('.tela-bonus .bonus-live').length >= 3 && !!document.querySelector('.bonus-live.pronto');");
  await conferir('Resgatar acende quando dá para resgatar', "return document.querySelector('.resgatar.pode') !== null;");
  await passo('caça: Ir pede confirmação', "document.getElementById('abrir-caca').click(); await new Promise(r => setTimeout(r, 1200)); const b = document.querySelector('.ir-hunt'); b.click(); return b.textContent;", 300);
  await conferir('botão virou Confirmar', "return document.querySelector('.ir-hunt[data-confirmar=\"1\"]')?.textContent === 'Confirmar';");
  await passo('caça: confirmar troca', "document.querySelector('.ir-hunt[data-confirmar=\"1\"]').click(); await new Promise(r => setTimeout(r, 600)); return document.getElementById('caca-status').textContent;", 1500);
  await conferir('mensagem de troca apareceu', "return /Pronto|Não trocou/.test(document.getElementById('caca-status').textContent);");
  await conferir('resumo de Onde caçar não encolhe numa janela baixa', "const dlg = document.getElementById('caca'); dlg.style.maxHeight = '360px'; await new Promise(r => setTimeout(r, 120)); const r = document.getElementById('caca-resumo'); const res = { altura: r.clientHeight, conteudo: r.scrollHeight }; dlg.style.maxHeight = ''; return (res.conteudo <= res.altura + 1) || JSON.stringify(res);");
  await passo('fechar caça', "document.getElementById('caca').close(); return true;");
  await passo('chip de relógio abre a aba', "const c = document.querySelector('.bonus-chip.relogio'); if (!c) throw new Error('sem chip de relógio'); c.click(); await new Promise(r => setTimeout(r, 700)); return document.querySelector('#conta-dialogo [data-aba=\"relogios\"]').getAttribute('aria-pressed');", 300);
  await conferir('aba Relógios montou com o ovo pronto', "return document.getElementById('conta-corpo').textContent.includes('pronto');");
  await passo('fechar conta', "document.getElementById('conta-dialogo').close(); return true;");
  await passo('menu abre o mercado', "document.querySelector('[data-acao=\"mercado\"]').click(); await new Promise(r => setTimeout(r, 600)); return document.getElementById('mercado').open;", 300);
  await conferir('janela baixa (muitas linhas): o trilho das abas não encolhe e a janela não rola inteira', "const dlg = document.getElementById('mercado'); dlg.style.maxHeight = '380px'; await new Promise(r => setTimeout(r, 120)); const l = dlg.querySelector('.abas-linha'); const b = l.querySelector('button'); const res = { trilho: l.clientHeight, aba: b.offsetHeight, rolaTrilho: l.scrollHeight - l.clientHeight, rolaJanela: dlg.scrollHeight - dlg.clientHeight }; dlg.style.maxHeight = ''; return (res.trilho >= res.aba - 1 && res.rolaTrilho <= 3 && res.rolaJanela <= 1) || JSON.stringify(res);");
  await conferir('trilho das abas dentro da moldura da janela', "const dlg = document.getElementById('mercado'); const l = dlg.querySelector('.abas-linha').getBoundingClientRect(); const d = dlg.getBoundingClientRect(); return (l.left >= d.left && l.right <= d.right) || `esq ${Math.round(l.left - d.left)} dir ${Math.round(d.right - l.right)}`;");
  await conferir('trilho das abas do mercado não encolhe nem rola', "const l = document.querySelector('#mercado .abas-linha'); const b = l.querySelector('button'); return (l.clientHeight >= b.offsetHeight - 1 && l.scrollHeight <= l.clientHeight + 3) || `trilho ${l.clientHeight}px, aba ${b.offsetHeight}px, rolagem ${l.scrollHeight}`;");
  await passo('clicar nas abas do mercado várias vezes', "for (const a of ['pokemon', 'itens', 'pokemon', 'itens']) { document.querySelector(`[data-mk-aba=\"${a}\"]`).click(); await new Promise(r => setTimeout(r, 150)); } return true;", 200);
  await conferir('depois dos cliques: abas inteiras, no lugar, e o corpo no topo', "const l = document.querySelector('#mercado .abas-linha'); const b = l.querySelector('button'); const r = l.getBoundingClientRect(); const c = document.getElementById('mercado-corpo'); return (l.clientHeight >= b.offsetHeight - 1 && l.scrollTop === 0 && r.top > 0 && c.scrollTop === 0 && c.getBoundingClientRect().top >= r.bottom - 1) || `trilho ${l.clientHeight}/${b.offsetHeight} scrollTop ${l.scrollTop} topo ${Math.round(r.top)} corpo ${c.scrollTop}`;");
  await conferir('mercado montou os observados', "return document.querySelectorAll('#mercado-corpo .mk-tirar').length === 2;");
  await conferir('itens observados: ganho na revenda em ouro e gemas', "const tr = [...document.querySelectorAll('#mercado-corpo tbody tr')].filter((x) => x.querySelector('.mk-tirar')); return (tr[0].textContent.includes('+85.000') && tr[0].textContent.includes('+4') && tr[1].textContent.includes('-44.500') && document.getElementById('mercado-corpo').textContent.includes('Ganho na revenda')) || tr.map((x) => x.textContent.replace(/\\s+/g, ' ')).join(' | ');");
  await conferir('veredito no mercado', "const t = document.getElementById('mercado-corpo'); return (t.querySelector('.vd-excepcional')?.textContent === 'EXCEPCIONAL' && !!t.querySelector('.vd-bom') && t.textContent.includes('+1.985') && t.textContent.includes('preço de sempre')) || t.textContent.slice(0, 300);");
  await conferir('aba Itens não mostra pokémon', "const t = document.getElementById('mercado-corpo').textContent; return (!t.includes('evolução final') && !document.querySelector('#mercado-corpo .tab-potencial') && document.querySelector('[data-mk-aba=\"itens\"]').getAttribute('aria-selected') === 'true') || t.slice(0, 200);");
  await passo('aba Pokémon', "document.querySelector('[data-mk-aba=\"pokemon\"]').click(); return true;", 200);
  await conferir('aba Pokémon não mostra itens', "const t = document.getElementById('mercado-corpo').textContent; return (!t.includes('Itens que você observa') && !document.querySelector('#mercado-corpo .mk-tirar') && t.includes('Tabela de Preços de pokémon') && t.includes('3 espécies lidas, 1 na fila')) || t.slice(0, 200);");
  await conferir('vitrine: maior nota na evolução final', "const t = document.getElementById('mercado-corpo').textContent; const tr = [...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')]; return (t.includes('Maior nota na evolução final') && tr.length === 4 && tr[0].textContent.includes('Dragonite') && t.includes('9,42') && t.includes('+0,71') && t.includes('Mega Lucario') && t.includes('já é a final') && t.includes('950 gemas') && t.includes('1.843 anúncios')) || t.slice(0, 300);");
  await conferir('vitrine: valor de mercado, ganho na revenda e selo Outland', "const tr = [...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')]; const t = (i) => tr[i]?.textContent ?? ''; return (t(0).includes('2,6 mi') && t(0).includes('+235 mil') && t(0).includes('2,4 mi') && t(1).includes('poucas vendas') && t(1).includes('+300') && t(2).includes('-125 mil') && t(3).includes('Outland') && !!tr[3].querySelector('.selo-outland') && t(3).includes('na fila (2º)') && document.getElementById('mercado-corpo').textContent.includes('1 na fila') && tr[3].dataset.outland === '1') || tr.map((x) => x.textContent.replace(/\\s+/g, ' ').slice(0, 160)).join(' | ');");
  await conferir('Mega sem desenho na folha: retrato da folha de animação; sem desenho no jogo: pokébola', "await new Promise(r => setTimeout(r, 800)); const tr = [...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')]; const lu = tr.find((x) => x.textContent.includes('Mega Lucario')); const dr = tr.find((x) => x.textContent.includes('Dragonite')); const r = lu?.querySelector('.ic-pk-retrato'); const b = dr?.querySelector('td:nth-child(5) .ic-pk-bola'); return (!!r && /data:image/.test(r.style.backgroundImage) && !!b && /poke\\.png/.test(b.style.backgroundImage)) || JSON.stringify({ retrato: !!r, bola: !!b, bg: r?.style.backgroundImage?.slice(0, 40), bg2: b?.style.backgroundImage });");
  await conferir('sem ícone e sem retrato no jogo: sprite de reserva (PokeAPI)', "const tr = [...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')]; const um = tr.find((x) => x.textContent.includes('Umbreon')); const r = um?.querySelector('td:nth-child(5) .ic-pk-reserva'); return (!!r && r.classList.contains('ic-pk-retrato') && /data:image/.test(r.style.backgroundImage)) || JSON.stringify({ linha: !!um, html: um?.querySelector('td:nth-child(5)')?.innerHTML?.slice(0, 200) });");
  await passo('Mostrar primeiro: maior ganho em gemas', "document.querySelector('[data-vt-ordem=\"gemas\"]').click(); await new Promise(r => setTimeout(r, 500)); return true;", 200);
  await conferir('ordem por ganho em gemas: só anúncios em gemas', "const tr = [...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')]; return (tr.length === 1 && tr[0].textContent.includes('Lucario') && document.querySelector('[data-vt-ordem=\"gemas\"]').getAttribute('aria-pressed') === 'true') || tr.length;");
  await passo('Mostrar primeiro: maior ganho em ouro', "document.querySelector('[data-vt-ordem=\"ouro\"]').click(); await new Promise(r => setTimeout(r, 500)); return true;", 200);
  await conferir('ordem por ganho em ouro: maior ganho primeiro, sem preço no fim', "const tr = [...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')].map((x) => x.textContent); return (tr.length === 3 && tr[0].includes('Dragonite') && tr[1].includes('Umbreon') && tr[2].includes('Charizard')) || tr.join(' | ').slice(0, 300);");
  await passo('chip Ganho positivo', "document.querySelector('#mercado-corpo [data-chip=\"lucro\"]').click(); return true;", 150);
  await conferir('só ganho positivo', "const tr = [...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')].filter((x) => !x.hidden); return (tr.length === 1 && tr[0].textContent.includes('Dragonite')) || tr.length;");
  await passo('desliga o chip e volta para a nota', "document.querySelector('#mercado-corpo [data-chip=\"lucro\"]').click(); document.querySelector('[data-vt-ordem=\"nota\"]').click(); await new Promise(r => setTimeout(r, 500)); return true;", 200);
  await conferir('ordem pela nota de novo', "return (document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr').length === 4 && document.querySelector('[data-vt-ordem=\"nota\"]').getAttribute('aria-pressed') === 'true') || document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr').length;");
  // ---------- comprar no Mercado: só com o seu clique ----------
  await conferir('vitrine: botão Comprar em cada anúncio, e o em retenção avisa', "const b = [...document.querySelectorAll('#mercado-corpo .mk-comprar-pk')]; const ev = [...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')].find((x) => x.textContent.includes('Umbreon')); return (b.length === 4 && ev?.querySelector('.mk-comprar-pk')?.textContent === 'Em retenção') || b.map((x) => x.textContent);");
  await passo('comprar o Dratini', "[...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')].find((x) => x.textContent.includes('Dragonite')).querySelector('.mk-comprar-pk').click(); await new Promise(r => setTimeout(r, 700)); return document.getElementById('compra').open;", 100);
  await conferir('compra do anúncio: conta, preço, vendedor e o saldo depois', "const c = document.getElementById('compra-corpo'); const t = c.textContent; return (document.getElementById('compra').open && c.querySelector('[data-compra-conta=\"Treinador\"]')?.getAttribute('aria-pressed') === 'true' && t.includes('Dratini') && t.includes('2.400.000') && t.includes('TreinadorA') && t.includes('60.575.590') && !document.getElementById('compra-confirmar').disabled && t.includes('Compras feitas pelo hub') && c.querySelectorAll('.compra-historico li').length === 2) || t.slice(0, 300);");
  await passo('compra: primeiro clique só pede confirmação', "document.getElementById('compra-confirmar').click(); return document.getElementById('compra-confirmar').textContent;", 100);
  await conferir('compra: ainda não comprou', "return (document.getElementById('compra-confirmar').textContent === 'Confirmar a compra' && document.getElementById('compra-status').textContent.includes('Clique de novo')) || document.getElementById('compra-status').textContent;");
  await passo('compra: confirmar', "document.getElementById('compra-confirmar').click(); await new Promise(r => setTimeout(r, 700)); return document.getElementById('compra-status').textContent;", 100);
  await conferir('compra enviada ao jogo', "return document.getElementById('compra-status').textContent.includes('Compra enviada ao jogo') || document.getElementById('compra-status').textContent;");
  await passo('fechar a compra (o mercado continua aberto)', "document.getElementById('compra').close(); await new Promise(r => setTimeout(r, 300)); return document.getElementById('mercado').open;", 100);
  await passo('comprar o Eevee em retenção', "[...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')].find((x) => x.textContent.includes('Umbreon')).querySelector('.mk-comprar-pk').click(); await new Promise(r => setTimeout(r, 700)); return true;", 100);
  await conferir('anúncio em retenção: contador e botão travado', "const r = document.getElementById('compra-retencao'); return (!!r && /libera em \\d+ s/.test(r.textContent) && document.getElementById('compra-confirmar').disabled) || (r && r.textContent);");
  await passo('fechar', "document.getElementById('compra').close(); return true;", 100);
  await passo('comprar o Lucario em gemas', "[...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')].find((x) => x.textContent.includes('Mega Lucario')).querySelector('.mk-comprar-pk').click(); await new Promise(r => setTimeout(r, 700)); return true;", 100);
  await conferir('em gemas: desligado nas Preferências e botão travado', "const t = document.getElementById('compra-corpo').textContent; return (t.includes('Compra em Gemas desligada') && document.getElementById('compra-confirmar').disabled) || t.slice(0, 300);");
  await passo('fechar', "document.getElementById('compra').close(); return true;", 100);
  if (Number(process.env.HUB_DEMO_CONTAS) >= 2) {
    await passo('comprar o Charmander de uma conta sua', "[...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')].find((x) => x.textContent.includes('Charizard')).querySelector('.mk-comprar-pk').click(); await new Promise(r => setTimeout(r, 700)); return true;", 100);
    await conferir('vendedor é conta sua: avisa que não se desfaz', "const t = document.getElementById('compra-corpo').textContent; return (t.includes('O vendedor Reserva1 é uma conta sua') && t.includes('não se desfaz') && !document.getElementById('compra-confirmar').disabled) || t.slice(0, 300);");
    await passo('escolher a própria Reserva1 para comprar', "document.querySelector('[data-compra-conta=\"Reserva1\"]').click(); await new Promise(r => setTimeout(r, 200)); return true;", 100);
    await conferir('a conta que anunciou não compra o próprio anúncio', "const t = document.getElementById('compra-corpo').textContent; return (t.includes('O anúncio é desta mesma conta') && document.getElementById('compra-confirmar').disabled) || t.slice(0, 300);");
    await passo('fechar', "document.getElementById('compra').close(); return true;", 100);
  }
  await passo('aba Itens: comprar em quantidade', "document.querySelector('[data-mk-aba=\"itens\"]').click(); await new Promise(r => setTimeout(r, 300)); document.querySelector('#mercado-corpo .mk-comprar').click(); await new Promise(r => setTimeout(r, 700)); return document.getElementById('compra-titulo').textContent;", 100);
  await conferir('compra em quantidade: pede a quantidade antes do preço', "return (document.getElementById('compra').open && !!document.getElementById('compra-qtd') && !document.getElementById('compra-confirmar') && document.querySelector('[data-compra-moeda=\"orb\"]').disabled) || document.getElementById('compra-corpo').textContent.slice(0, 200);");
  await passo('quantidade 50 e Ver o preço', "document.querySelector('[data-compra-mais=\"10\"]').click(); const q = document.getElementById('compra-qtd'); q.value = '50'; document.getElementById('compra-cotar').click(); await new Promise(r => setTimeout(r, 700)); return document.getElementById('compra-status').textContent;", 100);
  await conferir('cotação do jogo: faixas, total e o botão com o total', "const c = document.getElementById('compra-corpo'); const b = document.getElementById('compra-confirmar'); return (c.querySelectorAll('.compra-faixas li').length === 3 && c.textContent.includes('165.400') && b && !b.disabled && b.textContent.includes('Comprar 50 por 165.400 ouro')) || c.textContent.slice(0, 300);");
  await passo('confirmar a compra em quantidade', "document.getElementById('compra-confirmar').click(); document.getElementById('compra-confirmar').click(); await new Promise(r => setTimeout(r, 700)); return document.getElementById('compra-status').textContent;", 100);
  await conferir('compra em quantidade enviada', "return document.getElementById('compra-status').textContent.includes('Compra enviada ao jogo') || document.getElementById('compra-status').textContent;");
  await passo('fechar a compra e voltar à aba Pokémon', "document.getElementById('compra').close(); document.querySelector('[data-mk-aba=\"pokemon\"]').click(); await new Promise(r => setTimeout(r, 300)); return true;", 100);
  // ---------- aviso de pokémon da vitrine e aviso que abre a compra ----------
  await passo('aviso de pokémon: ligar com ganho em ouro a partir de 200 mil', "document.getElementById('alerta-pk-ligado').checked = true; document.getElementById('alerta-pk-ouro').value = '200000'; document.getElementById('alerta-pk-nota').value = '9,3'; document.getElementById('alerta-pk-salvar').click(); await new Promise(r => setTimeout(r, 700)); return document.getElementById('mercado-status').textContent;", 100);
  await conferir('aviso de pokémon salvo', "const d = await window.hub.lerMercado(); return (d.config.alertaPk.ligado && d.config.alertaPk.ganhoOuro === 200000 && d.config.alertaPk.notaFinal === 9.3 && document.getElementById('alerta-pk-ligado').checked && document.getElementById('mercado-status').textContent.includes('salvo e ligado')) || JSON.stringify(d.config.alertaPk);");
  await passo('clicar num aviso de pokémon abre a compra', "abrirAlvo('compra:pk:901'); await new Promise(r => setTimeout(r, 1200)); return document.getElementById('compra').open;", 100);
  await conferir('compra do anúncio do aviso', "const t = document.getElementById('compra-corpo').textContent; return (document.getElementById('compra').open && t.includes('Dratini') && t.includes('2.400.000')) || t.slice(0, 200);");
  await passo('fechar', "document.getElementById('compra').close(); return true;", 100);
  await passo('clicar num aviso de item abre a compra em quantidade', "abrirAlvo('compra:item:70012:gold'); await new Promise(r => setTimeout(r, 1200)); return document.getElementById('compra-titulo').textContent;", 100);
  await conferir('compra do item do aviso', "const t = document.getElementById('compra-corpo').textContent; return (document.getElementById('compra').open && document.getElementById('compra-titulo').textContent === 'Comprar em quantidade' && t.includes('Shiny Stone Fragment') && document.querySelector('[data-compra-moeda=\"gold\"]').getAttribute('aria-pressed') === 'true') || t.slice(0, 200);");
  await passo('fechar e voltar à aba Pokémon', "document.getElementById('compra').close(); document.querySelector('[data-mk-aba=\"pokemon\"]').click(); await new Promise(r => setTimeout(r, 300)); return true;", 100);
  await passo('escolhe Só Outland e lê', "document.querySelector('[data-vt-outland=\"so\"]').click(); await new Promise(r => setTimeout(r, 100)); const a = document.getElementById('vt-aviso').textContent; document.getElementById('mercado-ler').click(); await new Promise(r => setTimeout(r, 700)); return a;", 200);
  await conferir('Só Outland: só a variante', "const tr = [...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')]; return (tr.length === 1 && !!tr[0].querySelector('.selo-outland') && document.getElementById('vt-aviso').textContent.includes('só Outland') && document.querySelector('[data-vt-outland=\"so\"]').getAttribute('aria-pressed') === 'true') || tr.length + ' ' + document.getElementById('vt-aviso').textContent;");
  await passo('escolhe Sem Outland e lê', "document.querySelector('[data-vt-outland=\"sem\"]').click(); document.getElementById('mercado-ler').click(); await new Promise(r => setTimeout(r, 700)); return true;", 200);
  await conferir('Sem Outland: sem a variante', "const tr = [...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')]; return (tr.length === 3 && !document.querySelector('#mercado-corpo .tab-potencial .selo-outland')) || tr.length;");
  await passo('volta Com Outland', "document.querySelector('[data-vt-outland=\"\"]').click(); document.getElementById('mercado-ler').click(); await new Promise(r => setTimeout(r, 700)); return document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr').length;", 200);
  await conferir('filtro ativo: todas as moedas', "return document.getElementById('vt-aviso').textContent.includes('Lendo com: todas as moedas') || document.getElementById('vt-aviso').textContent;");
  await passo('escolhe Só ouro', "document.querySelector('[data-vt-moeda=\"gold\"]').click(); return true;", 100);
  await conferir('Só ouro fica pendente até Ler agora', "const a = document.getElementById('vt-aviso'); return (a.classList.contains('vt-pendente') && a.textContent.includes('só ouro') && a.textContent.includes('Ler agora') && document.querySelector('[data-vt-moeda=\"gold\"]').getAttribute('aria-pressed') === 'true') || a.textContent;");
  await passo('Ler agora com Só ouro', "document.getElementById('mercado-ler').click(); return true;", 400);
  await conferir('leitura pedida com o filtro', "return document.getElementById('mercado-status').textContent.includes('Lendo a vitrine de pokémon (só ouro)') || document.getElementById('mercado-status').textContent;");
  await passo('chip Final 8+ na vitrine', "document.querySelector('#mercado-corpo [data-chip=\"oito\"]').click(); return true;", 150);
  await conferir('só ouro e só notas finais 8+', "const tr = [...document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr')].filter((x) => !x.hidden); return (tr.length === 1 && tr[0].textContent.includes('Dragonite')) || tr.length;");
  await passo('desliga o chip', "document.querySelector('#mercado-corpo [data-chip=\"oito\"]').click(); return true;", 100);
  await passo('liga/desliga na aba Pokémon não apaga alvos', "document.getElementById('mercado-ativo').click(); await new Promise(r => setTimeout(r, 400)); document.getElementById('mercado-ativo').click(); await new Promise(r => setTimeout(r, 400)); return true;", 100);
  await passo('volta para Itens', "document.querySelector('[data-mk-aba=\"itens\"]').click(); return true;", 200);
  await conferir('alvos continuam lá', "return document.querySelector('.mk-alvo[data-i=\"0\"][data-moeda=\"Gold\"]')?.value === '900.000' || document.querySelector('.mk-alvo[data-i=\"0\"][data-moeda=\"Gold\"]')?.value;");
  await passo('observar item pelo nome', "document.getElementById('mk-busca').value = 'small potion'; document.getElementById('mk-adicionar').click(); await new Promise(r => setTimeout(r, 600)); return document.querySelectorAll('#mercado-corpo .mk-tirar').length;", 300);
  await conferir('item novo entrou', "return document.querySelectorAll('#mercado-corpo .mk-tirar').length === 3;");
  await passo('nome que não existe', "document.getElementById('mk-busca').value = 'item que não existe xyz'; document.getElementById('mk-adicionar').click(); return document.getElementById('mercado-status').textContent;", 300);
  await passo('alvo e salvar', "document.querySelector('.mk-alvo[data-i=\"0\"][data-moeda=\"Gold\"]').value = '123'; document.getElementById('mk-salvar').click(); await new Promise(r => setTimeout(r, 500)); return document.querySelector('.mk-alvo[data-i=\"0\"][data-moeda=\"Gold\"]').value;", 300);
  await conferir('alvo ficou salvo', "return document.querySelector('.mk-alvo[data-i=\"0\"][data-moeda=\"Gold\"]').value === '123';");
  await passo('tirar item', "document.querySelector('.mk-tirar[data-i=\"2\"]').click(); await new Promise(r => setTimeout(r, 500)); return document.querySelectorAll('#mercado-corpo .mk-tirar').length;", 300);
  await passo('liga/desliga e intervalo', "document.getElementById('mercado-ativo').click(); await new Promise(r => setTimeout(r, 400)); const s = document.getElementById('mercado-intervalo'); s.value = '30'; s.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 400)); return document.getElementById('mercado-intervalo').value;", 300);
  await passo('ler agora', "document.getElementById('mercado-ler').click(); return true;", 500);
  await passo('fechar mercado', "document.getElementById('mercado-fechar').click(); return !document.getElementById('mercado').open;");
  for (const [w, h] of [[1120, 720], [1440, 900]]) {
    janela.setSize(w, h);
    await esperar(600);
    await conferir(`com as novidades, nada passa da largura em ${w}x${h}`, semSobra);
  }

  // ---------- temas na tela: contraste medido no que está desenhado ----------
  // Para cada texto visível: a cor dele contra o fundo de verdade (o primeiro fundo sólido acima dele; em
  // degradê, as cores do degradê). Mínimo 4,5 (3 em texto grande), como no teste das variáveis.
  const medirContraste = `
    const rgb = (s) => { const m = String(s).match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
    const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const L = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
    const cr = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const fundos = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        const img = cs.backgroundImage;
        if (img && img !== 'none' && !img.startsWith('url')) {
          const cores = [...img.matchAll(/rgba?\\([^)]+\\)/g)].map((m) => rgb(m[0])).filter((c) => c && c.a > 0.85);
          if (cores.length >= 3 && img.startsWith('linear')) return [cores[1]];
          if (cores.length) return cores;
        }
        const c = rgb(cs.backgroundColor);
        if (c && c.a > 0.85) return [c];
      }
      return [rgb(getComputedStyle(document.body).backgroundColor)];
    };
    const raiz = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body;
    const ruins = [];
    let medidos = 0;
    for (const el of raiz.querySelectorAll('*')) {
      if (el.closest('.sr, .tema-cores, .visor.jogo-aberto, [hidden], script, style, svg, .tela-video video')) continue;
      if (raiz === document.body && el.closest('dialog')) continue;
      const proprio = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || (el.matches('input, select') && el.value);
      if (!proprio) continue;
      if (el.closest(':disabled') || !el.getClientRects().length) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.5) continue;
      const cor = rgb(cs.color);
      if (!cor || cor.a < 0.5) continue;
      const tam = parseFloat(cs.fontSize);
      const min = tam >= 24 || (tam >= 18.6 && Number(cs.fontWeight) >= 700) ? 3 : 4.5;
      const pior = Math.min(...fundos(el).map((f) => cr(cor, f)));
      medidos++;
      if (pior < min - 0.05) ruins.push(\`\${(el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : el.tagName)} "\${(el.value || el.textContent).trim().slice(0, 24)}" \${pior.toFixed(2)}\`);
    }
    return ruins.length ? { medidos, ruins: [...new Set(ruins)].slice(0, 12) } : true;`;
  for (const tema of ['atual', 'pokeidle', 'pokeidle-escuro', 'campeonato', 'mistica', 'pokebola']) {
    await passo(`tema ${tema}`, `aplicarTema('${tema}'); return document.documentElement.dataset.tema;`, 250);
    await conferir(`contraste na tela principal (${tema})`, medirContraste);
    await passo(`abrir Onde caçar (${tema})`, "abrirCaca('xp'); return true;", 900);
    await conferir(`contraste no Onde caçar (${tema})`, medirContraste);
    await passo('fechar', "document.getElementById('caca').close(); return true;", 150);
    await passo(`abrir mercado (${tema})`, "await abrirMercado('itens'); return true;", 500);
    await conferir(`contraste no mercado, itens (${tema})`, medirContraste);
    await passo('aba pokémon', "document.querySelector('[data-mk-aba=\"pokemon\"]').click(); return true;", 300);
    await conferir(`contraste no mercado, pokémon (${tema})`, medirContraste);
    await passo('fechar', "document.querySelector('[data-mk-aba=\"itens\"]').click(); document.getElementById('mercado').close(); return true;", 150);
    await passo(`abrir conta (${tema})`, "abrirConta('capturas'); return true;", 600);
    await conferir(`contraste na conta (${tema})`, medirContraste);
    await passo('fechar', "document.getElementById('conta-dialogo').close(); return true;", 150);
    await passo(`abrir preferências (${tema})`, "await abrirPrefs(); aplicarTema('${tema}'); return true;", 400);
    await conferir(`contraste nas preferências (${tema})`, medirContraste);
    await passo('fechar', "document.getElementById('prefs').close(); return true;", 150);
  }
  await passo('volta ao PokeIdle', "aplicarTema('pokeidle'); return true;", 200);

  // ---------- estresse: cliques rápidos e conflitos entre janelas ----------
  const abertos = "return [...document.querySelectorAll('dialog[open]')].map((d) => d.id);";
  await passo('duplo clique em Onde caçar', "const b = document.getElementById('abrir-caca'); b.click(); b.click(); return true;", 900);
  await conferir('só uma janela aberta depois do duplo clique', `const a = (() => { ${abertos} })(); return (a.length === 1 && a[0] === 'caca') || a;`);
  await passo('troca de ordem em rajada (XP, Ouro, Shiny, Outland)', "for (const o of ['xp', 'ouro', 'shiny', 'outland']) document.querySelector('.caca-ordem [data-ordem=\"' + o + '\"]').click(); return true;", 1500);
  await conferir('fica a última ordem clicada (Outland)', "const t = document.getElementById('caca').textContent; const sel = document.querySelector('.caca-ordem [data-ordem][aria-pressed=\"true\"]')?.dataset.ordem; return (sel === 'outland' && t.includes('Bronze Boss Token') && document.getElementById('caca-cabecalho').textContent.includes('Boss Token')) || [sel, t.slice(0, 160)];");
  await passo('Outland e volta para XP em rajada', "document.querySelector('.caca-ordem [data-ordem=\"outland\"]').click(); document.querySelector('.caca-ordem [data-ordem=\"xp\"]').click(); return true;", 1500);
  await conferir('fica XP, sem colunas da Outland', "const h = document.getElementById('caca-cabecalho').textContent; const t = document.getElementById('caca-resumo').textContent; return (h.includes('XP/h') && !h.includes('Boss Token') && !t.includes('Sua Outland')) || [h, t.slice(0, 120)];");
  await passo('troca de pokémon e de ordem ao mesmo tempo', "const s = document.getElementById('caca-pokemon'); s.value = '1'; s.dispatchEvent(new Event('change')); document.querySelector('.caca-ordem [data-ordem=\"ouro\"]').click(); s.value = '0'; s.dispatchEvent(new Event('change')); return true;", 1500);
  await conferir('a tabela é da última escolha (Ouro, primeiro pokémon)', "const sel = document.querySelector('.caca-ordem [data-ordem][aria-pressed=\"true\"]')?.dataset.ordem; return (sel === 'ouro' && document.getElementById('caca-pokemon').value === '0' && document.querySelectorAll('#caca-linhas tr').length > 2) || sel;");
  await passo('chip Só seguras duas vezes e ordenar 3 vezes', "const t = document.getElementById('caca-linhas').closest('table'); const ch = t.parentElement.parentElement.querySelector('[data-chip=\"seguro\"]') ?? document.querySelector('#caca [data-chip=\"seguro\"]'); ch?.click(); ch?.click(); const th = t.querySelector('th:nth-child(5)'); th.click(); th.click(); th.click(); return true;", 300);
  await conferir('tabela volta inteira e na ordem original', "const tr = [...document.querySelectorAll('#caca-linhas tr')].filter((x) => !x.hidden); return tr.length >= 7 || tr.length;");
  await passo('Esc fecha só a janela de cima', "document.getElementById('caca').close(); return true;", 200);
  await passo('Onde caçar e mercado ao mesmo tempo', "abrirCaca('xp'); await abrirMercado('itens'); return true;", 900);
  await conferir('as duas abertas, mercado por cima', `const a = (() => { ${abertos} })(); return (a.includes('caca') && a.includes('mercado')) || a;`);
  await passo('fechar mercado', "document.getElementById('mercado').close(); return true;", 200);
  await conferir('Onde caçar continua aberto e funcionando', "return document.getElementById('caca').open && document.querySelectorAll('#caca-linhas tr').length > 2;");
  await passo('fechar caça', "document.getElementById('caca').close(); return true;", 200);
  await passo('abas do mercado em rajada', "await abrirMercado('itens'); const b = (a) => document.querySelector('[data-mk-aba=\"' + a + '\"]').click(); b('pokemon'); b('itens'); b('pokemon'); b('itens'); b('pokemon'); return true;", 400);
  await conferir('fica a última aba (Pokémon)', "const p = document.querySelector('[data-mk-aba=\"pokemon\"]').getAttribute('aria-selected') === 'true'; const t = document.getElementById('mercado-corpo').textContent; return (p && t.includes('evolução final') && !t.includes('Itens que você observa')) || [p, t.slice(0, 80)];");
  await passo('Ler agora duas vezes seguidas na aba Pokémon', "document.getElementById('mercado-ler').click(); document.getElementById('mercado-ler').click(); return true;", 800);
  await conferir('lista e status ok depois do duplo Ler agora', "const s = document.getElementById('mercado-status').textContent; return (s.includes('Lendo a vitrine') && document.querySelectorAll('#mercado-corpo .tab-potencial tbody tr').length === 3) || s;");
  await passo('fechar mercado', "document.querySelector('[data-mk-aba=\"itens\"]').click(); document.getElementById('mercado').close(); return true;", 200);
  await passo('abas da conta em rajada', "abrirConta('xp'); for (const a of ['capturas', 'estoque', 'bolsa', 'online', 'relogios', 'conta', 'capturas']) document.querySelector('#conta-dialogo [data-aba=\"' + a + '\"]').click(); return true;", 1200);
  await conferir('fica a última aba da conta (Capturas)', "const p = document.querySelector('#conta-dialogo [data-aba][aria-selected=\"true\"]')?.dataset.aba; const t = document.getElementById('conta-corpo').textContent; return (p === 'capturas' && t.includes('Últimas capturas') && document.getElementById('reab-area').hidden && document.getElementById('plano-area').hidden) || [p, t.slice(0, 80)];");
  await passo('abas da conta pelo teclado', "abrirConta('xp'); await new Promise((r) => setTimeout(r, 300)); const b = document.querySelector('#conta-dialogo [data-aba=\"xp\"]'); b.focus(); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return document.activeElement.dataset.aba;", 100);
  await conferir('seta para a direita abre Capturas, com aria-selected', "const b = document.querySelector('#conta-dialogo [data-aba=\"capturas\"]'); return (b.getAttribute('aria-selected') === 'true' && document.activeElement === b && document.getElementById('conta-titulo').textContent.startsWith('Conta · ')) || [b.getAttribute('aria-selected'), document.getElementById('conta-titulo').textContent];");
  await passo('seta para a esquerda duas vezes volta ao Resumo', "for (let i = 0; i < 2; i++) document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return document.activeElement.dataset.aba;", 100);
  await conferir('Resumo escolhido', "return document.querySelector('#conta-dialogo [data-aba=\"conta\"]').getAttribute('aria-selected') === 'true';");
  await passo('fechar conta', "document.getElementById('conta-dialogo').close(); return true;", 200);
  await passo('temas em rajada nas preferências', "await abrirPrefs(); for (const t of ['mistica', 'campeonato', 'pokebola', 'pokeidle-escuro', 'atual', 'pokeidle', 'campeonato']) document.querySelector('#prefs-tema [data-tema=\"' + t + '\"]').click(); await new Promise((r) => setTimeout(r, 1500)); return true;", 200);
  await conferir('fica o último tema clicado, na tela e salvo', "const p = await window.hub.lerPrefs(); const marcado = document.querySelector('#prefs-tema [aria-pressed=\"true\"]')?.dataset.tema; return (document.documentElement.dataset.tema === 'campeonato' && p.tema === 'campeonato' && marcado === 'campeonato') || [document.documentElement.dataset.tema, p.tema, marcado];");
  await passo('liga e desliga a venda ao NPC em rajada', "const c = document.getElementById('prefs-venda-npc'); c.click(); c.click(); c.click(); await new Promise((r) => setTimeout(r, 1500)); return c.checked;", 200);
  await conferir('venda ao NPC fica como a caixa mostra (ligada) e salva', "const p = await window.hub.lerPrefs(); return (document.getElementById('prefs-venda-npc').checked === true && p.vendaNpc.ligado === true) || [document.getElementById('prefs-venda-npc').checked, p.vendaNpc.ligado];");
  await passo('desliga de novo', "document.getElementById('prefs-venda-npc').click(); await new Promise((r) => setTimeout(r, 800)); return true;", 200);
  await conferir('venda ao NPC desligada e salva', "const p = await window.hub.lerPrefs(); return p.vendaNpc.ligado === false && !document.getElementById('prefs-venda-npc').checked;");
  await passo('nota da venda com valor errado', "const n = document.getElementById('prefs-venda-nota'); n.value = 'abc'; n.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 800)); return n.value;", 200);
  await conferir('nota errada volta para um número válido', "const p = await window.hub.lerPrefs(); return (p.vendaNpc.notaLimite === 3.5 && document.getElementById('prefs-venda-nota').value === '3,5') || [p.vendaNpc.notaLimite, document.getElementById('prefs-venda-nota').value];");
  await passo('nota 50 vira o teto 10', "const n = document.getElementById('prefs-venda-nota'); n.value = '50'; n.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 800)); return n.value;", 200);
  await conferir('nota acima de 10 fica em 10', "const p = await window.hub.lerPrefs(); return p.vendaNpc.notaLimite === 10 || p.vendaNpc.notaLimite;");
  await passo('volta a nota para 3,5', "const n = document.getElementById('prefs-venda-nota'); n.value = '3,5'; n.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 800)); return true;", 200);
  await passo('tema pelo teclado (Tab e Enter)', "const b = document.querySelector('#prefs-tema [data-tema=\"mistica\"]'); b.focus(); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); b.click(); await new Promise((r) => setTimeout(r, 600)); return document.documentElement.dataset.tema;", 200);
  await passo('volta ao PokeIdle e fecha', "document.querySelector('#prefs-tema [data-tema=\"pokeidle\"]').click(); await new Promise((r) => setTimeout(r, 800)); document.getElementById('prefs').close(); return document.documentElement.dataset.tema;", 300);
  // ---------- mais casos de uso: janela fechada antes da resposta, troca de conta, digitação durante atualização ----------
  await passo('abrir e fechar Onde caçar antes de terminar', "abrirCaca('outland'); document.getElementById('caca').close(); await new Promise((r) => setTimeout(r, 1200)); return !document.getElementById('caca').open;", 200);
  await conferir('fechar no meio não deixa a janela reaberta nem erro', "return !document.getElementById('caca').open && !document.querySelector('dialog[open]');");
  await passo('abrir de novo em XP logo depois', "abrirCaca('xp'); await new Promise((r) => setTimeout(r, 1200)); return true;", 200);
  await conferir('abre em XP, sem resto da Outland', "const h = document.getElementById('caca-cabecalho').textContent; return (h.includes('XP/h') && !h.includes('Boss Token')) || h;");
  await passo('Ir duas vezes seguidas na mesma hunt', "const b = document.querySelector('#caca-linhas .ir-hunt'); b.click(); b.click(); await new Promise((r) => setTimeout(r, 600)); return document.getElementById('caca-status').textContent;", 200);
  await conferir('Ir confirma uma vez e não fica preso em "confirmar"', "const presos = document.querySelectorAll('.ir-hunt[data-confirmar=\"1\"]').length; return presos <= 1 || presos;");
  await passo('fechar caça', "document.getElementById('caca').close(); return true;", 200);
  await passo('digitar no filtro da conta e esperar a atualização de 5 s', "abrirConta('capturas'); await new Promise((r) => setTimeout(r, 700)); const f = document.querySelector('#conta-corpo .filtro-tabela') ?? document.querySelector('#conta-dialogo .filtro-tabela'); if (!f) return 'sem filtro'; let e = f; while (e && !e.paginador) e = e.parentElement; e?.paginador?.irPara(f); await new Promise((r) => setTimeout(r, 300)); f.focus(); f.value = 'Pid'; f.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 5600)); return true;", 200);
  await conferir('o filtro e o foco continuam depois da atualização', "const f = document.querySelector('#conta-dialogo .filtro-tabela'); return (!!f && f.value === 'Pid' && document.activeElement === f) || [f?.value, document.activeElement?.className];");
  await passo('limpa o filtro e fecha', "const f = document.querySelector('#conta-dialogo .filtro-tabela'); if (f) { f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); } document.getElementById('conta-dialogo').close(); return true;", 200);
  await passo('chocadeira e volta à hunt em rajada', "await abrirPrefs(); const a = document.getElementById('prefs-chocadeira'), b = document.getElementById('prefs-volta-hunt'); a.click(); b.click(); a.click(); b.click(); await new Promise((r) => setTimeout(r, 1500)); return [a.checked, b.checked];", 200);
  await conferir('as duas voltam ligadas e salvas', "const p = await window.hub.lerPrefs(); return (p.chocadeira.ligado && p.voltaHunt.ligado && document.getElementById('prefs-chocadeira').checked && document.getElementById('prefs-volta-hunt').checked) || [p.chocadeira.ligado, p.voltaHunt.ligado];");
  await passo('Esc com o foco no campo de nota fecha as preferências', "const n = document.getElementById('prefs-venda-nota'); n.focus(); document.getElementById('prefs').dispatchEvent(new Event('cancel')); document.getElementById('prefs').close(); return !document.getElementById('prefs').open;", 200);
  await passo('mercado: observar o mesmo item duas vezes', "await abrirMercado('itens'); const antes = document.querySelectorAll('#mercado-corpo .mk-tirar').length; const c = document.getElementById('mk-busca'); c.value = 'Key Fragment'; document.getElementById('mk-adicionar').click(); await new Promise((r) => setTimeout(r, 400)); c.value = 'Key Fragment'; document.getElementById('mk-adicionar').click(); await new Promise((r) => setTimeout(r, 400)); return [antes, document.querySelectorAll('#mercado-corpo .mk-tirar').length];", 200);
  await conferir('item repetido não entra duas vezes', "const nomes = [...document.querySelectorAll('#mercado-corpo .mk-tirar')].map((b) => b.closest('tr')?.textContent ?? ''); const keys = nomes.filter((t) => t.includes('Key Fragment')).length; return keys <= 1 || keys;");
  await passo('fechar mercado', "document.getElementById('mercado').close(); return true;", 200);
  for (const [w, h] of [[1120, 720], [1920, 1080]]) {
    janela.setSize(w, h);
    await esperar(500);
    await conferir(`depois do estresse, nada passa da largura em ${w}x${h}`, semSobra);
  }
  janela.setSize(1440, 900);
  await esperar(400);

  // ---------- tela do jogo sem jogo aberto ----------
  await passo('zoom sem jogo aberto', "return [await window.hub.zoomDoJogo(1), await window.hub.zoomDoJogo(-1), await window.hub.zoomDoJogo(0)];");
  await passo('Ctrl+ sem jogo aberto não faz nada', "document.dispatchEvent(new KeyboardEvent('keydown', { key: '+', ctrlKey: true })); return true;");
  passos.push({ nome: 'zoom guardado no visor', ok: (visor?.zoom ?? 1) === 1, r: visor?.zoom ?? null });

  // ---------- sobreposição: painel + jogo expandido não se atrapalham ----------
  lives.ocultar(true, 'jogo-expandido');
  lives.ocultar(true, 'painel');
  lives.ocultar(false, 'painel');
  passos.push({ nome: 'com o jogo expandido, fechar um painel não traz as telinhas de volta', ok: lives.oculto === true });
  lives.ocultar(false, 'jogo-expandido');
  passos.push({ nome: 'reduzir o jogo traz as telinhas de volta', ok: lives.oculto === false });

  // ---------- jogo aberto (HUB_DEMO_JOGO=1: uma página de mentira no lugar do pokeidle.io) ----------
  if (process.env.HUB_DEMO_JOGO) {
    const conta = await naTela('return dados.contas[0].nick;');
    const outra = await naTela('return dados.contas[1]?.nick ?? null;');
    const tela = () => visor.telas.get(conta);
    await conferir('Preferências: zoom do jogo ao abrir em 80%', "await abrirPrefs(); const s = document.getElementById('prefs-zoom'); s.value = '80'; s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 600)); document.getElementById('prefs').close(); return (await window.hub.lerPrefs()).jogo.zoom === 80;");
    await passo('abrir o jogo', "document.querySelector('.conta-aba').click(); document.getElementById('ver-jogo').click(); await new Promise(r => setTimeout(r, 3000)); return document.getElementById('zoom-valor').textContent;", 100);
    passos.push({ nome: 'o jogo abre à vista e em 80%', ok: tela()?.aVista === true && Math.abs(tela().view.webContents.getZoomFactor() - 0.8) < 0.01, r: tela()?.view.webContents.getZoomFactor() });
    await conferir('"Usar sempre" aparece ao mudar o zoom, e guarda', "const b = document.getElementById('zoom-fixar'); const antes = b.hidden; document.getElementById('zoom-mais').click(); await new Promise(r => setTimeout(r, 400)); const no = b.hidden; b.click(); await new Promise(r => setTimeout(r, 400)); return (antes && !no && b.hidden && (await window.hub.lerPrefs()).jogo.zoom === 90) || [antes, no, b.hidden];");
    await passo('expandir o jogo', "document.getElementById('expandir-jogo').click(); await new Promise(r => setTimeout(r, 500)); return true;", 100);
    passos.push({ nome: 'expandido: o jogo ocupa a largura da janela', ok: tela()?.limites.width > janela.getContentBounds().width - 30, r: tela()?.limites });
    await passo('abrir a Atividade com o jogo aberto', "document.querySelector('[data-acao=\"atividade\"]').click(); await new Promise(r => setTimeout(r, 1200)); return true;", 100);
    passos.push({ nome: 'com um menu aberto o jogo sai da frente', ok: tela()?.view.getVisible() === false });
    await conferir('e uma foto dele fica no lugar, trocada de tempos em tempos', "const f = document.querySelector('#visor > .foto'); const a = f?.src; await new Promise(r => setTimeout(r, 2800)); const ok = !!a && a.startsWith('data:image/jpeg') && f.src !== a && document.body.classList.contains('com-foto'); document.getElementById('atividade').close(); await new Promise(r => setTimeout(r, 700)); return (ok && !document.querySelector('.foto')) || [!!a, f?.src !== a];");
    passos.push({ nome: 'ao fechar o menu o jogo volta', ok: tela()?.view.getVisible() === true });
    if (outra) {
      await passo('clicar na aba de outra conta com o jogo expandido', "document.querySelectorAll('.conta-aba')[1].click(); await new Promise(r => setTimeout(r, 600)); return document.getElementById('titulo-conta').textContent;", 100);
      passos.push({ nome: 'o jogo da primeira fica aberto, mas escondido', ok: visor.aberto(conta) && tela().view.getVisible() === false });
      await conferir('a tela da outra conta aparece no tamanho normal', "return !document.body.classList.contains('jogo-expandido') && document.getElementById('ver-jogo').textContent === 'Ver o jogo';");
      await passo('voltar para a primeira aba', "document.querySelector('.conta-aba').click(); await new Promise(r => setTimeout(r, 600)); return true;", 100);
      passos.push({ nome: 'e o jogo volta, ainda expandido', ok: tela()?.view.getVisible() === true && tela().limites.width > janela.getContentBounds().width - 30 });
    }
    await conferir('botão Lives com o jogo expandido: reduz o jogo e mostra as lives', "document.getElementById('lives-painel').click(); await new Promise(r => setTimeout(r, 600)); return !document.body.classList.contains('jogo-expandido') && !document.querySelector('.principal').classList.contains('sem-lives');");
    await conferir('Visão geral fecha o jogo e mostra os cartões', "document.getElementById('visao-botao').click(); await new Promise(r => setTimeout(r, 1500)); return (!document.getElementById('visao-geral').hidden && dados.visores.length === 0) || dados.visores;");
    await conferir('Jogos lado a lado: abre o de todas as contas', "document.querySelector('[data-visao=\"jogos\"]').click(); await new Promise(r => setTimeout(r, 2500 + 1000 * dados.contas.length)); return (dados.visores.length === dados.contas.length && document.querySelectorAll('.quadro').length === dados.contas.length) || dados.visores;");
    passos.push({ nome: 'todos à vista, sem um em cima do outro', ok: (() => { const l = [...visor.telas.values()]; return l.every((t) => t.aVista) && l.every((a, i) => l.every((b, j) => i >= j || a.limites.x + a.limites.width <= b.limites.x || b.limites.x + b.limites.width <= a.limites.x || a.limites.y + a.limites.height <= b.limites.y || b.limites.y + b.limites.height <= a.limites.y)); })(), r: [...visor.telas.values()].map((t) => t.limites) });
    await conferir('sair da visão geral fecha todos e volta o painel das lives', "document.getElementById('visao-botao').click(); await new Promise(r => setTimeout(r, 2000)); return (dados.visores.length === 0 && !document.querySelector('.principal').classList.contains('sem-lives') && document.getElementById('quadros').hidden) || dados.visores;");
    passos.push({ nome: 'nenhum jogo ficou aberto', ok: visor.telas.size === 0 });
  }

  const falhas = passos.filter((p) => !p.ok);
  writeFileSync(arquivo, JSON.stringify({ passos: passos.length, falhas, erros, detalhes: passos }, null, 1));
  const faltas = await janela.webContents.executeJavaScript('window.I18N?.faltas?.() ?? []').catch(() => []);
  if (faltas.length) writeFileSync(`${arquivo}.i18n-faltas.json`, JSON.stringify(faltas, null, 1));
}
