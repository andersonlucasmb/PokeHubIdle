// Teste de responsividade (HUB_TESTE_RESP=pasta, em modo demonstração): abre cada tela e cada diálogo
// em vários tamanhos de janela, procura sobra para fora da janela, diálogo que não cabe, tabela com
// rolagem de lado, texto cortado e texto encavalado, e grava um print de cada combinação.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Os três primeiros são a janela dividida com outro programa (metade de 1366, de 1536 e de 1920).
export const TAMANHOS = [[683, 728], [768, 816], [960, 1010], [1120, 720], [1280, 720], [1366, 768], [1536, 816], [1600, 900], [1920, 1010], [2560, 1400]];

const ESTADOS = {
  principal: '',
  'so-lives': "await window.hub.mostrarVideo(true); await new Promise(r => setTimeout(r, 1200)); if (innerWidth < 1024) document.getElementById('lives-painel').click(); await new Promise(r => setTimeout(r, 900));",
  'lateral-grupo': "document.querySelector('[data-abre=\"conta\"]').click();",
  'caca-xp': "document.querySelector('[data-acao=\"caca:xp\"]').click();",
  'caca-shiny': "document.querySelector('[data-acao=\"caca:shiny\"]').click();",
  'caca-outland': "document.querySelector('[data-acao=\"caca:outland\"]').click();",
  'conta-conta': "document.getElementById('abrir-conta').click();",
  'conta-xp': "document.querySelector('[data-acao=\"conta:xp\"]').click();",
  'conta-capturas': "document.querySelector('[data-acao=\"conta:capturas\"]').click();",
  'conta-estoque': "document.querySelector('[data-acao=\"conta:estoque\"]').click();",
  'conta-bolsa': "document.querySelector('[data-acao=\"conta:bolsa\"]').click();",
  'conta-online': "document.querySelector('[data-acao=\"conta:online\"]').click();",
  'conta-relogios': "document.querySelector('[data-acao=\"conta:relogios\"]').click();",
  mercado: "document.querySelector('[data-acao=\"mercado\"]').click();",
  'mercado-pokemon': "document.querySelector('[data-acao=\"mercado-pokemon\"]').click();",
  'mercado-auto': "document.querySelector('[data-acao=\"mercado-auto\"]').click();",
  'mercado-auto-pokemon': "document.querySelector('[data-acao=\"mercado-auto\"]').click(); await new Promise(r => setTimeout(r, 900)); const t = document.getElementById('ca-tipo'); t.value = 'pokemon'; t.dispatchEvent(new Event('change', { bubbles: true }));",
  prefs: "document.querySelector('[data-acao=\"prefs\"]').click();",
  registro: "document.querySelector('[data-acao=\"registro\"]').click();",
  automacoes: "document.getElementById('abrir-auto').click();",
  apoie: "document.getElementById('abrir-apoie').click();",
  'aviso-lives': "await window.hub.ligarLives(false); await new Promise(r => setTimeout(r, 1300)); document.getElementById('lives-ligar').click();",
  'lives-opcoes': "document.getElementById('lives-opcoes-botao').click();",
  'lives-desligadas': "await window.hub.ligarLives(false); await new Promise(r => setTimeout(r, 1300));",
  atividade: "document.querySelector('[data-acao=\"atividade\"]').click();",
  pontos: "document.querySelector('[data-acao=\"pontos\"]').click();",
  objetivos: "document.querySelector('[data-acao=\"objetivos\"]').click();",
  voto: "document.querySelector('[data-acao=\"voto\"]').click();",
  monitor: "document.getElementById('memoria').click();",
  passe: "document.querySelector('[data-acao=\"passe\"]').click();",
  novidades: "document.querySelector('[data-acao=\"novidades\"]').click();",
  problema: "document.querySelector('[data-acao=\"problema\"]').click();",
  'visao-geral': "document.getElementById('visao-botao').click(); await new Promise(r => setTimeout(r, 900));",
  'visao-larga': "mostrarPainelLives(false, false); document.getElementById('visao-botao').click(); await new Promise(r => setTimeout(r, 900));",
  'conta-historico': "document.getElementById('abrir-conta').click(); await new Promise(r => setTimeout(r, 600)); document.querySelector('#conta-dialogo [data-aba=\"historico\"]').click(); await new Promise(r => setTimeout(r, 1200));",
  ranking: "document.querySelector('[data-acao=\"ranking\"]').click(); await new Promise(r => setTimeout(r, 1200));",
  atalhos: "abrirAtalhos(); await new Promise(r => setTimeout(r, 300));",
  'problema-previa': "document.querySelector('[data-acao=\"problema\"]').click(); await new Promise(r => setTimeout(r, 500)); document.querySelector('.problema-previa').open = true;",
  'conta-discord': "document.getElementById('abrir-conta').click(); await new Promise(r => setTimeout(r, 600)); document.querySelector('#conta-dialogo [data-aba=\"discord\"]').click(); await new Promise(r => setTimeout(r, 900));",
  'compra-anuncio': "document.querySelector('[data-acao=\"mercado-pokemon\"]').click(); await new Promise(r => setTimeout(r, 900)); document.querySelector('#mercado-corpo .mk-comprar-pk').click(); await new Promise(r => setTimeout(r, 900));",
  'compra-lote': "document.querySelector('[data-acao=\"mercado\"]').click(); await new Promise(r => setTimeout(r, 900)); document.querySelector('#mercado-corpo .mk-comprar').click(); await new Promise(r => setTimeout(r, 900)); document.getElementById('compra-qtd').value = '60'; document.getElementById('compra-cotar').click(); await new Promise(r => setTimeout(r, 900));",
  'financas-extrato': "document.querySelector('[data-acao=\"financas:extrato\"]').click(); await new Promise(r => setTimeout(r, 900));",
  'financas-lucro': "document.querySelector('[data-acao=\"financas:lucro\"]').click(); await new Promise(r => setTimeout(r, 900));",
  'financas-comparar': "document.querySelector('[data-acao=\"financas:comparar\"]').click(); await new Promise(r => setTimeout(r, 900));",
  'precos-meus': "document.querySelector('[data-acao=\"precos:meus\"]').click(); await new Promise(r => setTimeout(r, 900));",
  'precos-tendencias': "document.querySelector('[data-acao=\"precos:tendencias\"]').click(); await new Promise(r => setTimeout(r, 900));",
  'precos-simular': "document.querySelector('[data-acao=\"precos:simular\"]').click(); await new Promise(r => setTimeout(r, 500)); const p = document.getElementById('sim-preco'); p.value = '4800000'; p.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 800));",
  'poder': "document.querySelector('[data-acao=\"poder\"]').click(); await new Promise(r => setTimeout(r, 900)); await new Promise(r => setTimeout(r, 500));",
  'poder-niveis': "document.querySelector('[data-acao=\"poder\"]').click(); await new Promise(r => setTimeout(r, 900)); document.querySelector('[data-pd-aba=\"niveis\"]').click(); await new Promise(r => setTimeout(r, 500));",
  'poder-rende': "document.querySelector('[data-acao=\"poder\"]').click(); await new Promise(r => setTimeout(r, 900)); document.querySelector('[data-pd-aba=\"rende\"]').click(); await new Promise(r => setTimeout(r, 500));",
  'poder-golpes': "document.querySelector('[data-acao=\"poder\"]').click(); await new Promise(r => setTimeout(r, 900)); document.querySelector('[data-pd-aba=\"golpes\"]').click(); await new Promise(r => setTimeout(r, 500));",
  'poder-duelo': "document.querySelector('[data-acao=\"poder\"]').click(); await new Promise(r => setTimeout(r, 900)); document.querySelector('[data-pd-aba=\"duelo\"]').click(); await new Promise(r => setTimeout(r, 300)); const s = document.getElementById('pd-rival'); s.value = '3'; s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 500));",
  galeria: "document.querySelector('[data-acao=\"galeria\"]').click(); await new Promise(r => setTimeout(r, 900));",
  'conta-plano-ouro': "document.getElementById('abrir-conta').click(); await new Promise(r => setTimeout(r, 900)); const c = document.getElementById('plano-ouro'); c.value = '100000000'; c.dispatchEvent(new Event('input')); await new Promise(r => setTimeout(r, 900)); let e = document.getElementById('plano-area'); while (e && !e.paginador) e = e.parentElement; e?.paginador?.irPara(document.getElementById('plano-area')); await new Promise(r => setTimeout(r, 500));",
  'prefs-discord': "await abrirPrefs(); document.getElementById('prefs-discord').checked = true; await salvarPrefsTela(); document.getElementById('prefs-discord').scrollIntoView();",
  // os mesmos, com o "Como funciona" aberto
  'caca-xp-info': "document.querySelector('[data-acao=\"caca:xp\"]').click(); await new Promise(r => setTimeout(r, 1500)); document.querySelector('dialog[open] .info-botao:not([hidden])')?.click();",
  'conta-capturas-info': "document.querySelector('[data-acao=\"conta:capturas\"]').click(); await new Promise(r => setTimeout(r, 1500)); document.querySelector('dialog[open] .info-botao:not([hidden])')?.click();",
  'conta-estoque-info': "document.querySelector('[data-acao=\"conta:estoque\"]').click(); await new Promise(r => setTimeout(r, 1500)); document.querySelector('dialog[open] .info-botao:not([hidden])')?.click();",
  'mercado-info': "document.querySelector('[data-acao=\"mercado\"]').click(); await new Promise(r => setTimeout(r, 1500)); document.querySelector('dialog[open] .info-botao:not([hidden])')?.click();",
  'lives-opcoes-info': "document.getElementById('lives-opcoes-botao').click(); await new Promise(r => setTimeout(r, 1500)); document.querySelector('#lives-opcoes .info-botao.solto')?.click();",
};

const FECHAR = `document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  if (typeof fecharGrupoLateral === 'function') fecharGrupoLateral();
  document.body.classList.remove('jogo-expandido');
  if (document.getElementById('info-popup').open) document.getElementById('info-popup').close();
  if (typeof visaoGeral !== 'undefined' && visaoGeral) await ligarVisaoGeral(false);
  document.querySelector('.principal').classList.remove('so-lives');
  if (typeof mostrarPainelLives === 'function' && document.querySelector('.principal').classList.contains('sem-lives')) mostrarPainelLives(true, false);
  if (!document.getElementById('lives-opcoes').hidden) document.getElementById('lives-opcoes-botao').click();
  if (document.querySelector('.coluna-lives').dataset.ligadas === 'false') { await window.hub.ligarLives(true); await new Promise(r => setTimeout(r, 1300)); }`;

// Roda na página: devolve a lista de problemas do que está visível agora.
const CONFERIR = `
  const problemas = [];
  const flutua = (el) => !!el.closest('.lat-grupo.aberto .lat-itens, .lives-opcoes-menu, [role="tooltip"]');
  const visivel = (el) => { if (el.closest('.sr')) return false; const fechado = el.closest('details:not([open])'); if (fechado && el.closest('summary')?.parentElement !== fechado) return false; const s = getComputedStyle(el); if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const nome = (el) => (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/).join('.') : '') || el.tagName.toLowerCase();
  const caminho = (el) => { const p = []; for (let e = el; e && e !== document.body && p.length < 3; e = e.parentElement) p.unshift(nome(e)); return p.join(' > '); };
  const dialogo = document.querySelector('dialog#compra[open]') ?? document.querySelector('dialog[open]');
  const raiz = dialogo ?? document.body;
  // quem rola de lado (dentro dele a sobra é esperada, mas a rolagem de lado em si é um problema)
  const rolaDeLado = (el) => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e).overflowX; if (s === 'auto' || s === 'scroll' || s === 'hidden' || s === 'clip') return e; } return null; };
  for (const el of [...(dialogo ? [dialogo] : []), ...raiz.querySelectorAll('*')]) {
    if (!visivel(el)) continue;
    if (!dialogo && el.closest('dialog')) continue;
    const r = el.getBoundingClientRect();
    if (r.right > innerWidth + 1 || r.left < -1) { if (!rolaDeLado(el)) problemas.push({ tipo: 'sai da janela', el: caminho(el), direita: Math.round(r.right), largura: innerWidth }); }
    if (dialogo && el !== dialogo && r.right > dialogo.getBoundingClientRect().right + 1) problemas.push({ tipo: 'cortado na borda do diálogo', el: caminho(el) });
    const s = getComputedStyle(el);
    if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2) problemas.push({ tipo: 'rolagem de lado', el: caminho(el), conteudo: el.scrollWidth, cabe: el.clientWidth });
    if ((s.overflowY === 'auto' || s.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 2) problemas.push({ tipo: 'rolagem', el: caminho(el), conteudo: el.scrollHeight, cabe: el.clientHeight });
    const coluna = el.closest('.coluna-conta, .coluna-lives');
    if (coluna && el !== coluna && !el.closest('.visor-feed') && !flutua(el) && r.right > coluna.getBoundingClientRect().right + 1) problemas.push({ tipo: 'sai do painel', el: caminho(el) });
    if (el.children.length && s.overflowY === 'hidden' && el.scrollHeight > el.clientHeight + 3 && !el.matches('.visor-feed, .visor, .paginado, .mini-visor, .abas-linha, dialog') && r.height > 0) problemas.push({ tipo: 'quadro cortado', el: caminho(el), conteudo: el.scrollHeight, cabe: el.clientHeight });
    const temTexto = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (temTexto && el.scrollWidth > el.clientWidth + 2 && (s.overflow === 'hidden' || s.overflowX === 'hidden' || s.overflowX === 'clip')) {
      problemas.push({ tipo: s.textOverflow === 'ellipsis' ? 'texto com reticências' : 'texto cortado', el: caminho(el), texto: el.textContent.trim().slice(0, 60) });
    }
  }
  // Palavra espremida: uma letra por linha.
  for (const el of raiz.querySelectorAll('*')) {
    if (el.children.length || !visivel(el) || (!dialogo && el.closest('dialog'))) continue;
    const t = el.textContent.trim();
    const r = el.getBoundingClientRect();
    if (t.length > 3 && !t.includes(' ') && r.width < 18 && r.height > 40) problemas.push({ tipo: 'palavra espremida', el: caminho(el), texto: t });
  }
  // Janela aberta sem nada para ler (ex.: popup "Como funciona" com o texto escondido por CSS).
  const popupInfo = document.querySelector('dialog#info-popup[open]');
  if (popupInfo) {
    const corpo = popupInfo.querySelector('#info-popup-corpo');
    const textoVisivel = [...(corpo?.querySelectorAll('*') ?? [])].some((el) => visivel(el) && el.textContent.trim());
    if (!textoVisivel) problemas.push({ tipo: 'popup vazio', el: '#info-popup' });
  }
  if (dialogo) {
    const r = dialogo.getBoundingClientRect();
    if (r.top < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.left < -1) problemas.push({ tipo: 'diálogo não cabe', el: nome(dialogo), caixa: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], janela: [innerWidth, innerHeight] });
  }
  // Páginas: um campo (uma live, um cartão, uma seção) só pode se dividir se for mais alto que a página inteira; as
  // listas, só com 3 linhas ou mais de cada lado.
  for (const el of raiz.querySelectorAll('.paginado')) {
    const p = el.paginador;
    if (!p || p.paginas.length < 2 || !el.getClientRects().length || (!dialogo && el.closest('dialog'))) continue;
    const onde = new Map();
    p.paginas.forEach((l, i) => l.forEach((u) => onde.set(u, i)));
    const paginasDe = (no, s = new Set()) => { if (onde.has(no)) s.add(onde.get(no)); (no.filhos ?? []).forEach((f) => paginasDe(f, s)); return s; };
    for (const d of p.divididos) {
      if (paginasDe(d).size < 2) continue;
      if (d.el.matches('figure, article, fieldset, li, tr')) problemas.push({ tipo: 'campo partido', el: caminho(d.el) });
      else if (!d.cheio && !d.lista && !d.filhos.some((f) => f.lista)) problemas.push({ tipo: 'campo partido', el: caminho(d.el), altura: Math.round(d.baixo - d.cima), pagina: el.clientHeight });
    }
    p.paginas.forEach((l, i) => { if (l.length && l.every((u) => u.cola)) problemas.push({ tipo: 'título sozinho', el: caminho(l[0].el), pagina: i + 1 }); });
  }
  const pagina = document.scrollingElement;
  if (pagina.scrollWidth > innerWidth + 1) problemas.push({ tipo: 'página rola de lado', conteudo: pagina.scrollWidth, janela: innerWidth });
  // texto encavalado: folhas de texto visíveis que se cruzam (fora do que rola escondido)
  const folhas = [...raiz.querySelectorAll('*')].filter((el) => !el.children.length && el.textContent.trim() && visivel(el) && !flutua(el) && (dialogo || !el.closest('dialog')));
  const caixas = folhas.map((el) => {
    const r = el.getBoundingClientRect();
    // recorta pela área visível de quem rola
    let c = { l: r.left, t: r.top, r: r.right, b: r.bottom };
    for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.overflow !== 'visible' || s.overflowY !== 'visible') { const p = e.getBoundingClientRect(); c = { l: Math.max(c.l, p.left), t: Math.max(c.t, p.top), r: Math.min(c.r, p.right), b: Math.min(c.b, p.bottom) }; }
    }
    return { el, ...c };
  }).filter((c) => c.r - c.l > 1 && c.b - c.t > 1);
  for (let i = 0; i < caixas.length; i++) for (let j = i + 1; j < caixas.length; j++) {
    const a = caixas[i], b = caixas[j];
    const x = Math.min(a.r, b.r) - Math.max(a.l, b.l), y = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (x > 3 && y > 3 && !a.el.contains(b.el) && !b.el.contains(a.el)) problemas.push({ tipo: 'texto encavalado', a: caminho(a.el) + ' «' + a.el.textContent.trim().slice(0, 25) + '»', b: caminho(b.el) + ' «' + b.el.textContent.trim().slice(0, 25) + '»' });
  }
  return problemas;`;

export async function rodarTesteResp(janela, { pasta }) {
  mkdirSync(pasta, { recursive: true });
  janela.webContents.once('destroyed', () => {});
  const wc = janela.webContents;
  const naTela = (codigo) => wc.executeJavaScript(`(async () => { ${codigo} })()`, true);
  const relatorio = [];
  await esperar(2500);
  const tamanhos = process.env.HUB_TESTE_TAMANHOS ? process.env.HUB_TESTE_TAMANHOS.split(',').map((t) => t.split('x').map(Number)) : TAMANHOS;
  const filtro = process.env.HUB_TESTE_ESTADOS ? new Set(process.env.HUB_TESTE_ESTADOS.split(',')) : null;
  // Permite medir abaixo do mínimo normal da janela (ex.: 1024x768) quando o tamanho é pedido.
  janela.setMinimumSize(Math.min(1100, ...tamanhos.map(([w]) => w)), Math.min(700, ...tamanhos.map(([, h]) => h)));
  for (const [w, h] of tamanhos) {
    janela.setSize(w, h);
    await esperar(700);
    for (const [estado, abrir] of Object.entries(ESTADOS)) {
      if (filtro && !filtro.has(estado)) continue;
      try {
        await naTela(FECHAR);
        await esperar(200);
        if (abrir) await naTela(abrir);
        await esperar(estado.startsWith('caca') ? 1800 : 700);
        const problemas = await naTela(CONFERIR);
        relatorio.push({ tamanho: `${w}x${h}`, estado, problemas });
        const img = await wc.capturePage();
        writeFileSync(join(pasta, `${w}x${h}-${estado}.png`), img.toPNG());
        // HUB_TESTE_PAGINAS=1: um print de cada página das caixas paginadas.
        if (process.env.HUB_TESTE_PAGINAS) {
          const vezes = await naTela("const d = document.querySelector('dialog[open]') ?? document.body; return Math.max(1, ...[...d.querySelectorAll('.paginado')].filter((e) => e.getClientRects().length && (d !== document.body || !e.closest('dialog'))).map((e) => e.paginador.paginas.length));");
          for (let n = 1; n < vezes; n++) {
            await naTela(`const d = document.querySelector('dialog[open]') ?? document.body; for (const e of d.querySelectorAll('.paginado')) if (e.getClientRects().length && e.paginador.paginas.length > ${n}) e.paginador.mostrar(${n});`);
            await esperar(250);
            for (const x of await naTela(CONFERIR)) if (!problemas.some((y) => JSON.stringify(y) === JSON.stringify(x))) problemas.push({ ...x, naPagina: n + 1 });
            writeFileSync(join(pasta, `${w}x${h}-${estado}-p${n + 1}.png`), (await wc.capturePage()).toPNG());
          }
        }
      } catch (e) {
        relatorio.push({ tamanho: `${w}x${h}`, estado, erro: e.message });
      }
    }
  }
  writeFileSync(join(pasta, 'relatorio.json'), JSON.stringify(relatorio, null, 1));
  // Modo coleta de tradução (HUB_I18N_COLETA=1): as frases em português que a tela mostrou sem tradução.
  const faltas = await janela.webContents.executeJavaScript('window.I18N?.faltas?.() ?? []').catch(() => []);
  if (faltas.length) writeFileSync(join(pasta, 'i18n-faltas.json'), JSON.stringify(faltas, null, 1));
}
