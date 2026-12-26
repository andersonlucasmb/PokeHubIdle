// A tela do hub. Recebe o estado a cada segundo e os eventos de batalha em lotes.
'use strict';

const $ = (id) => document.getElementById(id);
const num = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR'));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let dados = null;
let contaAtual = null;
const feeds = new Map(); // nick -> eventos (mais novo primeiro)
const MAX_FEED = 40;

const CLASSE_STATUS = {
  online: 'online',
  conectando: 'espera', reconectando: 'espera', pausada: 'espera', 'aberta-em-outro-lugar': 'espera', parada: '',
};
const classeDe = (status) => CLASSE_STATUS[status] ?? 'alerta';

function minutosAte(ms, agora) {
  const min = Math.ceil((ms - agora) / 60000);
  if (min <= 0) return null;
  if (min >= 48 * 60) return `${Math.floor(min / 1440)} dias`;
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
}

function nomeOuPadrao(n, padrao) {
  return n ? String(n) : padrao;
}

// ---------- eventos de batalha na telinha ----------
function linhaDoEvento(e) {
  switch (e.tipo) {
    case 'abate':
      return { classe: 'abate', icone: '▲', texto: `${nomeOuPadrao(e.nome, 'Selvagem')} derrotado`, mais: `+${num(e.xp)} XP  +${num(e.ouro)} ouro${e.raro ? '  item raro!' : ''}` };
    case 'captura':
      return e.shiny
        ? { classe: 'shiny', icone: '✦', texto: `${nomeOuPadrao(e.nome, 'Pokémon')} shiny capturado!`, mais: e.nivel ? `nv ${e.nivel}` : '' }
        : { classe: 'captura', icone: '◎', texto: `${nomeOuPadrao(e.nome, 'Pokémon')} capturado`, mais: [e.nivel ? `nv ${e.nivel}` : '', e.qualidade ? `q ${Number(e.qualidade).toFixed(2).replace('.', ',')}` : ''].filter(Boolean).join('  ') };
    case 'bola':
      return e.shiny ? { classe: 'shiny', icone: '✦', texto: 'Shiny à vista!', mais: e.sucesso ? 'a bola fechou' : '' } : null;
    case 'desmaio': return { classe: 'desmaio', icone: '✖', texto: 'Seu pokémon desmaiou', mais: '' };
    case 'fugiu': return { classe: 'fugiu', icone: '·', texto: `${nomeOuPadrao(e.nome, 'Selvagem')} escapou da bola`, mais: '' };
    case 'nivel': return { classe: 'captura', icone: '★', texto: e.nivel ? `Subiu para o nível ${e.nivel}` : 'Subiu de nível', mais: '' };
    case 'evolucao': return { classe: 'captura', icone: '★', texto: `${nomeOuPadrao(e.nome, 'Pokémon')} evoluiu`, mais: '' };
    default: return null;
  }
}

window.hub.aoEventos((lista) => {
  let brilhou = false;
  for (const e of lista) {
    if (e.tipo === 'spawn') {
      const f = feeds.get(e.nick) ?? [];
      f.alvo = e.nome ?? f.alvo;
      feeds.set(e.nick, f);
      continue;
    }
    const linha = linhaDoEvento(e);
    if (!linha) continue;
    const f = feeds.get(e.nick) ?? [];
    f.unshift({ ...linha, em: e.em, pk: e.nome ?? null });
    if (f.length > MAX_FEED) f.length = MAX_FEED;
    if (e.tipo === 'abate' && e.nome) f.alvo = e.nome;
    feeds.set(e.nick, f);
    if (linha.classe === 'shiny' && e.nick === contaAtual) brilhou = true;
  }
  desenharFeed();
  if (brilhou) acenderVisor();
});

function acenderVisor() {
  const el = $('flash');
  el.classList.remove('ativo');
  void el.offsetWidth; // reinicia a animação
  el.classList.add('ativo');
}

function desenharFeed() {
  const f = feeds.get(contaAtual) ?? [];
  porTexto($('visor-alvo'), f.alvo ?? (f.length ? '—' : 'esperando a primeira luta'));
  trocarHTML($('visor-alvo-ic'), f.alvo ? icPkFluido(ltDoNome(f.alvo)) : '');
  const agora = Date.now();
  trocarHTML($('feed'), f.slice(0, 12).map((l) => {
    const seg = Math.max(0, Math.round((agora - l.em) / 1000));
    const quando = seg < 60 ? `${seg}s` : `${Math.floor(seg / 60)}min`;
    return `<li class="${l.classe}"><span class="icone" aria-hidden="true">${l.icone}</span><span>${l.pk ? icPk(ltDoNome(l.pk), 22, 'ic-feed') : ''}${esc(l.texto)}${l.mais ? ` <span class="mais">${esc(l.mais)}</span>` : ''}</span><span class="quando">${quando}</span></li>`;
  }).join(''));
}

// Troca o HTML só quando mudou: a tela recebe dados a cada segundo, mas quase nada muda de um segundo para outro.
function trocarHTML(el, html) {
  if (el.__html === html) return;
  el.__html = html;
  el.innerHTML = html;
}

// Texto, atributo e hidden só quando mudam: escrever o mesmo valor de novo também acorda quem observa a página
// (páginas, ícones, tradução) e refaz as medidas. Em inglês e espanhol, compara com o texto já traduzido.
const jaEsta = (atual, novo) => atual === novo || (window.I18N?.idioma !== 'pt' && atual != null && atual === window.I18N?.t(novo));
function porTexto(el, v) {
  const t = String(v ?? '');
  if (el.childElementCount || !jaEsta(el.textContent, t)) el.textContent = t;
}
function porAtributo(el, nome, v) {
  if (!jaEsta(el.getAttribute(nome), String(v))) el.setAttribute(nome, v);
}
function porOculto(el, sim) {
  if (el.hidden !== !!sim) el.hidden = !!sim;
}

// ---------- textos explicativos: um ícone ⓘ que abre um popup ----------
// Os parágrafos que explicam como algo funciona (p.caca-nota sem .fica) ficam escondidos. Numa janela, um
// ícone ⓘ discreto no cabeçalho (ao lado do título) abre um popup com as explicações da aba que está à vista.
// Fora das janelas (o menu ⚙ das lives), o ícone fica no lugar do primeiro parágrafo do grupo.
// Status, avisos e erros levam a classe .fica e continuam à vista.
const notaEscondida = (n) => n.matches('p.caca-nota:not(.fica)') && (n.textContent ?? '').trim().length > 0;
const notasAVista = (raiz) => [...raiz.querySelectorAll('p.caca-nota:not(.fica)')].filter((n) => notaEscondida(n) && !n.closest('[hidden]') && !n.closest('#info-popup'));
function botaoDeInfo(classe = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `info-botao${classe ? ` ${classe}` : ''}`;
  b.textContent = 'i';
  b.title = 'Como funciona';
  b.setAttribute('aria-label', 'Como funciona');
  return b;
}
function arrumarInfos() {
  // Janelas: um ícone no cabeçalho, visível só quando a aba de agora tem explicação.
  for (const d of document.querySelectorAll('dialog')) {
    if (d.id === 'info-popup') continue;
    const cabeca = d.querySelector(':scope > .caca-cabeca');
    if (!cabeca) continue;
    let b = cabeca.querySelector(':scope > .info-botao');
    const tem = notasAVista(d).length > 0;
    if (!b && tem) {
      b = botaoDeInfo('no-cabecalho');
      const titulo = cabeca.querySelector('h2');
      if (titulo) titulo.after(b); else cabeca.prepend(b);
    }
    if (b && b.hidden !== !tem) b.hidden = !tem; // só mexe quando muda (senão o observador entra em laço)
  }
  // Fora das janelas: o ícone antes do primeiro parágrafo de cada grupo.
  for (const p of document.querySelectorAll('p.caca-nota:not(.fica)')) {
    if (p.closest('dialog')) continue;
    const anterior = p.previousElementSibling;
    if (anterior?.matches?.('p.caca-nota:not(.fica)') || anterior?.matches?.('.info-botao.solto')) continue;
    p.before(botaoDeInfo('solto'));
  }
}
function abrirInfo(botao) {
  let notas;
  if (botao.classList.contains('solto')) {
    notas = [];
    for (let x = botao.nextElementSibling; x?.matches?.('p.caca-nota:not(.fica)'); x = x.nextElementSibling) if (!x.hidden) notas.push(x);
  } else {
    notas = notasAVista(botao.closest('dialog'));
  }
  if (!notas.length) return;
  const titulo = botao.closest('dialog')?.querySelector('.caca-cabeca h2')?.textContent?.trim();
  $('info-popup-titulo').textContent = titulo ? `Como funciona · ${titulo}` : 'Como funciona';
  const corpo = $('info-popup-corpo');
  // Só as classes do popup: uma classe do lugar de origem (ex.: lives-nota, que some em tela baixa) não pode esconder o texto aqui.
  corpo.replaceChildren(...notas.map((n) => { const c = n.cloneNode(true); c.removeAttribute('id'); c.className = 'caca-nota fica'; return c; }));
  const pop = $('info-popup');
  if (!pop.open) {
    // Sem outra janela aberta, a tela do jogo ficaria por cima do popup: some enquanto ele está aberto.
    pop.dataset.escondeuJogo = String(!document.querySelector('dialog[open]'));
    if (pop.dataset.escondeuJogo === 'true') window.hub.sobreposicao(true);
    pop.showModal();
  }
  corpo.scrollTop = 0;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('.info-botao');
  if (b) { e.preventDefault(); e.stopPropagation(); abrirInfo(b); }
}, true);
let arrumarPendente = false;
// Só o que pode mudar um ícone: algo dentro de uma janela, ou um parágrafo que explica posto na página. O resto
// da tela (telinha, lives, rodapé) muda a cada segundo e não tem ícone para arrumar.
const mexeNosInfos = (m) => !!m.target.closest?.('dialog') || [...m.addedNodes].some((n) => n.nodeType === 1 && (n.matches('p.caca-nota, dialog') || n.querySelector('p.caca-nota, dialog')));
new MutationObserver((lista) => {
  if (arrumarPendente || !lista.some(mexeNosInfos)) return;
  arrumarPendente = true;
  queueMicrotask(() => { arrumarPendente = false; arrumarInfos(); });
}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });

// ---------- ícones do jogo (pokémons, pokébolas, itens) ----------
// O hub baixa do site do jogo só na primeira vez e guarda; aqui chegam o mapa e os endereços hubimg://.
let icones = null;
let tentativasIcones = 0;
async function carregarIcones() {
  try { icones = await window.hub.icones(); } catch { icones = null; }
  // O catálogo de espécies chega alguns segundos depois do jogo conectar: tenta de novo até ter tudo.
  const completo = icones?.atlas && Object.keys(icones?.nomes ?? {}).length && icones?.comItensDoJogo !== false;
  // Primeiras tentativas logo em seguida (o catálogo costuma chegar em segundos), depois a cada 30 s.
  if (!completo && ++tentativasIcones < 12) setTimeout(carregarIcones, tentativasIcones <= 3 ? 4000 : 30_000);
  if (icones?.atlas) prepararRecortes();
  // Depois de algumas tentativas sem a folha do jogo, as pokébolas no lugar dos ícones passam a pedir a reserva.
  else if (podeUsarReserva()) repintarBolas();
}
// Ícones de reserva (PokeAPI): só quando o do jogo não veio. A folha de ícones tem prioridade sempre.
let atlasFalhou = false;
const podeUsarReserva = () => !!icones?.atlas || atlasFalhou || tentativasIcones >= 4;
function repintarBolas() {
  document.querySelectorAll('.ic-pk[data-pintado="bola"]').forEach((el) => { delete el.dataset.pintado; });
  pintarIcones(document.body);
}

// Na folha do jogo cada desenho ocupa só parte da célula de 64 px (de 12 a 61 px, medido em 25/11): o hub
// acha o contorno de cada um uma vez, ao carregar a folha, para todos preencherem bem o espaço do ícone.
const recortes = new Map(); // looktype -> [x, y, lado] dentro da célula
let recortando = null;
function prepararRecortes() {
  const a = icones?.atlas;
  if (!a || recortando === a.imagem) return;
  recortando = a.imagem;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const px = g.getImageData(0, 0, c.width, c.height).data;
      const cel = a.cell;
      for (const [lt, [col, row]] of Object.entries(a.slots)) {
        let x0 = cel; let y0 = cel; let x1 = -1; let y1 = -1;
        for (let y = 0; y < cel; y++) {
          const base = ((row * cel + y) * c.width + col * cel) * 4;
          for (let x = 0; x < cel; x++) {
            if (px[base + x * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          }
        }
        if (x1 < 0) continue;
        const lado = Math.min(cel, Math.max(x1 - x0 + 1, y1 - y0 + 1) + 2);
        const limitar = (v) => Math.max(0, Math.min(cel - lado, v));
        recortes.set(lt, [limitar((x0 + x1 + 1) / 2 - lado / 2), limitar((y0 + y1 + 1) / 2 - lado / 2), lado]);
      }
      c.width = 0; c.height = 0; // solta a memória da folha
    } catch { /* sem recorte: usa a célula inteira */ }
    document.querySelectorAll('.ic-pk[data-pintado]').forEach((el) => { delete el.dataset.pintado; });
    pintarIcones(document.body);
  };
  // A folha do jogo não carregou: os ícones ficam sem ela (retrato do jogo e, depois, a reserva).
  img.onerror = () => {
    if (icones?.atlas !== a) return;
    atlasFalhou = true;
    icones = { ...icones, atlas: null };
    recortando = null;
    document.querySelectorAll('.ic-pk[data-pintado]').forEach((el) => { delete el.dataset.pintado; });
    pintarIcones(document.body);
  };
  img.src = a.imagem;
}
carregarIcones();
const ltDoNome = (nome) => (nome ? icones?.nomes?.[String(nome).toLowerCase()] ?? null : null);
// `lt`: um looktype ou uma lista em ordem de preferência (ex.: o shiny e depois o normal); usa o primeiro que
// tem ícone na folha.
// Sem desenho na folha (Megas, formas): o hub pede o retrato da folha de animação do jogo. Enquanto não chega,
// ou se o jogo não tiver desenho, fica uma pokébola no lugar (o que o próprio jogo mostra nesses casos).
function icPk(lt, px = 22, classe = '') {
  const lista = (Array.isArray(lt) ? lt : [lt]).map(Number).filter((x) => x > 1);
  const escolhido = lista.find((x) => icones?.atlas?.slots?.[String(x)]) ?? lista[0] ?? 0;
  return `<span class="ic-pk${classe ? ` ${classe}` : ''}" data-lt="${escolhido}" data-px="${Number(px)}" aria-hidden="true"></span>`;
}
// Ícone que acompanha o tamanho da caixa dele (visão geral, simulador): quem manda na largura é o CSS.
const icPkFluido = (lt, classe = '') => icPk(lt, 0, `fluido${classe ? ` ${classe}` : ''}`);
// O brilho do Shiny (o mesmo ✨ que o jogo usa), desenhado em pixels para acompanhar os ícones.
const icShiny = (classe = '') => `<svg class="ic-shiny${classe ? ` ${classe}` : ''}" viewBox="0 0 13 13" shape-rendering="crispEdges" aria-hidden="true" focusable="false"><path class="contorno" d="M4 1h3v2h1v1h2v3H8v1H7v2H4V8H3V7H1V4h2V3h1zM9 0h3v1h1v3h-1v1H9V4H8V1h1zM8 8h1V7h3v1h1v3h-1v1H9v-1H8z"/><path d="M5 2h1v2h1v1h2v1H7v1H6v2H5V7H4V6H2V5h2V4h1zM10 1h1v1h1v1h-1v1h-1V3H9V2h1zM10 8h1v1h1v1h-1v1h-1v-1H9V9h1z"/></svg>`;
const retratos = new Map(); // looktype -> Promise<dataURL|null>
const retratosProntos = new Map(); // looktype -> dataURL (para repintar sem piscar)
const reservasUsadas = new Set(); // looktypes desenhados com o sprite de reserva (PokeAPI)
const semDesenho = new Set(); // looktypes que ficaram sem retrato e sem reserva (pokébola)
function retratoDe(lt) {
  if (!retratos.has(lt)) {
    retratos.set(lt, (async () => {
      // Primeiro o retrato do jogo; sem ele, o sprite de reserva (PokeAPI), se estiver ligado.
      let q = await window.hub.retrato(Number(lt)).catch(() => null);
      if (!q) q = await window.hub.reserva(Number(lt)).catch(() => null);
      if (!q) return null;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = q.imagem;
      await img.decode();
      if (!(q.w > 0) || !(q.h > 0)) q = { ...q, x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
      if (q.reserva) reservasUsadas.add(lt);
      // Recorta o quadro e tira a sobra transparente, para o desenho preencher o ícone.
      const c = document.createElement('canvas');
      c.width = q.w; c.height = q.h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, q.x, q.y, q.w, q.h, 0, 0, q.w, q.h);
      const px = g.getImageData(0, 0, q.w, q.h).data;
      let x0 = q.w; let y0 = q.h; let x1 = -1; let y1 = -1;
      for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) if (px[(y * q.w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return null;
      const lado = Math.max(x1 - x0 + 1, y1 - y0 + 1) + 2;
      const o = document.createElement('canvas');
      o.width = lado; o.height = lado;
      o.getContext('2d').drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, Math.floor((lado - (x1 - x0 + 1)) / 2), Math.floor((lado - (y1 - y0 + 1)) / 2), x1 - x0 + 1, y1 - y0 + 1);
      const url = o.toDataURL();
      retratosProntos.set(lt, url);
      return url;
    })().catch(() => null).then((url) => { if (!url) semDesenho.add(lt); return url; }));
  }
  return retratos.get(lt);
}
function icItem(id, px = 20) {
  // Item sem ícone no jogo: o ícone genérico da bolsa, como o jogo faz.
  const src = icones?.itens?.[String(id)] ?? (Number(id) > 0 ? icones?.generico : null);
  return src ? `<img class="ic-item" src="${esc(src)}" width="${Number(px)}" height="${Number(px)}" alt="" aria-hidden="true" loading="lazy">` : '';
}
// Variantes que usam o mesmo nome ou o mesmo desenho do pokémon normal: Outland (2001–2059 e as antigas
// 10501–10548) e as cópias de Orre (13000+). O selo deixa claro na tabela que é outra espécie.
function seloVariante(speciesId) {
  const id = Number(speciesId);
  if ((id >= 2001 && id <= 2059) || (id >= 10501 && id <= 10548)) return ' <span class="selo-variante selo-outland" title="Variante da Outland: outra espécie, com outro preço e outra nota">Outland</span>';
  if (id >= 13000 && id < 14000) return ' <span class="selo-variante selo-orre" title="Cópia de Orre: outra espécie, com outro preço">Orre</span>';
  return '';
}
function icBola(id, px = 20) {
  const src = icones?.bolas?.[String(id)] ?? icones?.itens?.[String(id)];
  return src ? `<img class="ic-item" src="${esc(src)}" width="${Number(px)}" height="${Number(px)}" alt="" aria-hidden="true" loading="lazy">` : '';
}
// A página não aceita estilo escrito no HTML: o recorte da folha de ícones é posto por aqui.
function pintarIcones(raiz) {
  const a = icones?.atlas;
  if (!raiz?.querySelectorAll) return;
  const lista = raiz.matches?.('.ic-pk[data-lt]') ? [raiz] : raiz.querySelectorAll('.ic-pk[data-lt]:not([data-pintado="1"])');
  for (const el of lista) {
    const fluido = el.dataset.px === '0';
    const px = Number(el.dataset.px) || 22;
    if (!fluido) { el.style.width = `${px}px`; el.style.height = `${px}px`; }
    const slot = a?.slots?.[el.dataset.lt];
    if (!slot) {
      const lt = Number(el.dataset.lt);
      const pronto = retratosProntos.get(lt);
      const pintarRetrato = (url) => {
        el.classList.remove('ic-pk-bola');
        el.classList.add('ic-pk-retrato');
        el.classList.toggle('ic-pk-reserva', reservasUsadas.has(lt));
        el.style.backgroundImage = `url("${url}")`;
        el.dataset.pintado = '1';
      };
      if (pronto) { pintarRetrato(pronto); continue; }
      // Pokébola no lugar; o retrato vem depois, se o jogo tiver.
      el.classList.add('ic-pk-bola');
      const bola = icones?.bolas?.['1'];
      el.style.backgroundImage = bola ? `url("${bola}")` : '';
      el.dataset.pintado = 'bola';
      if (lt > 1 && podeUsarReserva()) retratoDe(lt).then((url) => { if (url && el.isConnected && Number(el.dataset.lt) === lt) pintarRetrato(url); });
      continue;
    }
    el.classList.remove('ic-pk-bola', 'ic-pk-retrato', 'ic-pk-reserva');
    const [rx, ry, lado] = recortes.get(el.dataset.lt) ?? [0, 0, a.cell];
    const [largura, altura] = [a.cols * a.cell, a.rows * a.cell];
    const [x, y] = [slot[0] * a.cell + rx, slot[1] * a.cell + ry];
    el.style.backgroundImage = `url("${a.imagem}")`;
    if (fluido) { // em porcentagem da caixa: não precisa pintar de novo quando ela muda de tamanho
      el.style.backgroundSize = `${(largura / lado) * 100}% ${(altura / lado) * 100}%`;
      el.style.backgroundPosition = `${(x / Math.max(1, largura - lado)) * 100}% ${(y / Math.max(1, altura - lado)) * 100}%`;
    } else {
      const k = px / lado;
      el.style.backgroundSize = `${largura * k}px ${altura * k}px`;
      el.style.backgroundPosition = `${-x * k}px ${-y * k}px`;
    }
    el.dataset.pintado = '1';
  }
}
new MutationObserver((mudancas) => {
  for (const m of mudancas) for (const n of m.addedNodes) if (n.nodeType === 1) pintarIcones(n);
}).observe(document.body, { childList: true, subtree: true });
// Ícone que não carregou (sem rede na primeira vez): some, em vez de mostrar imagem quebrada.
document.addEventListener('error', (e) => { if (e.target?.classList?.contains('ic-item')) e.target.hidden = true; }, true);

// ---------- estado geral ----------
window.hub.aoAtualizar((d) => {
  window.__atualizacoes = (window.__atualizacoes ?? 0) + 1; // usado pelo teste de economia
  dados = d;
  if (!contaAtual || !d.contas.some((c) => c.nick === contaAtual)) contaAtual = d.contas[0]?.nick ?? null;
  desenharTopo();
  desenharVisaoGeral();
  desenharConta();
  desenharLives();
  desenharRegistro();
  desenharFeed();
  desenharLivesDasContas();
  conferirRegras();
});

function desenharAtualizacao() {
  const a = dados.atualizacao;
  const b = $('atualizar');
  const sit = a?.situacao;
  porOculto(b, !['pronta', 'disponivel', 'baixando-portatil', 'portatil-pronta'].includes(sit));
  if (b.hidden) return;
  const portatil = a.modo === 'portatil';
  b.disabled = sit === 'baixando-portatil';
  if (sit === 'pronta') {
    b.dataset.acao = 'instalar';
    porTexto(b, `Atualizar para ${a.versaoNova}`);
    porAtributo(b, 'title', `Versão ${a.versaoNova} baixada e conferida. Clique para reiniciar e instalar.`);
  } else if (sit === 'baixando-portatil') {
    b.dataset.acao = '';
    porTexto(b, `Baixando ${a.versaoNova}… ${a.progresso ?? 0}%`);
    porAtributo(b, 'title', 'Baixando do GitHub para a mesma pasta.');
  } else if (sit === 'portatil-pronta') {
    b.dataset.acao = 'abrir-portatil';
    porTexto(b, `Abrir a versão ${a.versaoNova}`);
    porAtributo(b, 'title', `${a.arquivo ?? 'Portátil novo'} baixado e conferido. Clique para abrir o novo.`);
  } else if (portatil) {
    b.dataset.acao = 'baixar-portatil';
    porTexto(b, `Baixar a versão ${a.versaoNova}`);
    porAtributo(b, 'title', `Você está na ${a.versao}. Clique para baixar a nova.${a.erro ? ` Da última vez: ${a.erro}.` : ''}`);
  } else {
    b.dataset.acao = 'pagina';
    porTexto(b, `Versão ${a.versaoNova} no GitHub`);
    b.title = a.modo === 'bat' ? `Você está na ${a.versao}. Pelo código: git pull e rode de novo.`
      : `Você está na ${a.versao}.`;
  }
}
$('atualizar').addEventListener('click', async (ev) => {
  const acao = ev.currentTarget.dataset.acao;
  if (acao === 'instalar') window.hub.instalarAtualizacao();
  else if (acao === 'baixar-portatil') { ev.currentTarget.disabled = true; const r = await window.hub.baixarPortatil(); if (!r?.ok && r?.motivo) { ev.currentTarget.disabled = false; ev.currentTarget.title = `Não baixou: ${r.motivo}. Clique para tentar de novo.`; } }
  else if (acao === 'abrir-portatil') window.hub.abrirPortatil();
  else if (acao === 'pagina') window.hub.paginaDaAtualizacao();
});

function desenharVpn() {
  const v = dados.vpn;
  const b = $('rodape-vpn');
  porOculto(b, !v);
  if (!v) return;
  const proxy = v.nomes?.length === 1 && v.nomes[0] === 'proxy';
  const texto = proxy ? 'Proxy ligado? Desligue para jogar' : 'VPN ligada? Desligue para jogar';
  porTexto(b, texto);
  porAtributo(b, 'title', `${(v.motivos ?? []).join('; ')}. O jogo bloqueia VPN, VPS e proxy. Clique para conferir de novo.`);
}
$('rodape-vpn').addEventListener('click', async (ev) => {
  const b = ev.currentTarget;
  b.disabled = true;
  const r = await window.hub.conferirVpn().catch(() => null);
  b.disabled = false;
  if (r && !r.vpn) { dados.vpn = null; desenharVpn(); }
});

function desenharTopo() {
  desenharAtualizacao();
  desenharVpn();
  const pt = dados.monitor?.partes;
  const livesMb = pt && (pt.twitch?.mb || pt.kick?.mb) ? ` (Twitch ${num(pt.twitch?.mb ?? 0)} · Kick ${num(pt.kick?.mb ?? 0)})` : '';
  porTexto($('memoria'), `${dados.monitor?.cpuPc != null ? `CPU ${Math.round(dados.monitor.cpuPc)}% · ` : ''}${num(dados.memoriaMB)} MB${livesMb} · ${(dados.contas ?? []).filter((c) => c.status === 'online').length}/${(dados.contas ?? []).length} online`);
  // "Todas na conexão leve": aparece quando há conta pausada ou a tela do jogo aberta.
  const precisaLeve = jogosAbertos().length > 0 || (dados.contas ?? []).some((c) => ['pausada', 'parada'].includes(c.status));
  porOculto($('todas-leves'), !precisaLeve);
  // Treinadores online (o mesmo número do canto da tela do jogo).
  const on = dados.online?.online;
  porOculto($('rodape-online'), on == null);
  if (on != null) porTexto($('rodape-online'), `${num(on)} treinadores online`);
  const novos = dados.atividadeNova ?? 0;
  porOculto($('lat-atividade-selo'), !novos);
  porTexto($('lat-atividade-selo'), novos > 9 ? '9+' : String(novos));
  for (const id of ['lat-flutuante', 'rodape-flutuante']) porAtributo($(id), 'aria-pressed', String(!!dados.flutuanteAberto));
  const parar = $('parar');
  porAtributo(parar, 'aria-pressed', String(dados.parado));
  porTexto(parar, dados.parado ? 'Comandos parados: liberar' : 'Parar tudo');
  const varias = dados.contas.length > 1; // com uma conta só, não há o que destacar
  trocarHTML($('contas'), dados.contas.map((c) => {
    const p = varias && c.principal;
    const novos = c.nick === contaAtual ? 0 : (dados.atividadePorConta?.[c.nick] ?? 0);
    const selo = novos ? `<span class="aba-selo" data-atividade-nick="${esc(c.nick)}" title="${novos === 1 ? '1 aviso novo desta conta' : `${novos} avisos novos desta conta`}: clique para ver" aria-label="${novos === 1 ? '1 aviso novo' : `${novos} avisos novos`}">${novos > 9 ? '9+' : novos}</span>` : '';
    return `<button class="conta-aba${p ? ' aba-principal' : ''}" data-nick="${esc(c.nick)}" aria-current="${c.nick === contaAtual}"${p ? ' title="Conta principal: em destaque e com os bônus das lives"' : ''}><span class="ponto ${classeDe(c.status)}"></span>${p ? '<span class="estrela" aria-label="principal">★</span>' : ''}<span class="aba-nick" translate="no" title="${esc(c.nick)}">${esc(c.nick)}</span>${jogosAbertos().includes(c.nick) ? '<span class="aba-jogo" title="Jogo aberto" aria-label="jogo aberto"></span>' : ''}${c.termosPendentes ? '<span class="aba-alerta" title="Falta aceitar os Termos novos no jogo" aria-label="falta aceitar os Termos">!</span>' : ''}${c.captcha ? '<span class="aba-alerta aba-captcha" title="O jogo pediu a verificação de humano: abra o jogo desta conta e confirme. Até lá o hub não manda nada por ela." aria-label="verificação de humano pendente">?</span>' : ''}${selo}</button>`;
  }).join(''));
  // A conta aberta na tela já está sendo vista: os avisos novos dela contam como vistos.
  if (contaAtual && (dados.atividadePorConta?.[contaAtual] ?? 0) > 0 && document.visibilityState === 'visible') window.hub.verContaNaAtividade(contaAtual);
  // Até 4 contas (Termos do PokeIdle): com 4, o botão explica em vez de abrir o login.
  const cheio = dados.contas.length >= 4;
  $('adicionar').disabled = cheio;
  porAtributo($('adicionar'), 'title', cheio ? 'Já há 4 contas: os Termos do PokeIdle permitem até 4 por pessoa' : 'Entrar com mais uma conta do PokeIdle (até 4)');
  trocarHTML($('adicionar'), `Adicionar<span class="so-largo"> conta</span>${dados.contas.length ? `<span class="contador">${dados.contas.length}/4</span>` : ''}`);
  const principal = dados.contas.find((c) => c.principal);
  // Só a principal pode estar vinculada à Twitch/Kick no jogo; uma secundária vinculada aparece em alerta.
  const vinculadas = dados.contas.filter((c) => !c.principal && (c.lives?.twitch?.vinculado || c.lives?.kick?.vinculado)).map((c) => c.nick);
  const ur = dados.ultimoResgate;
  const resgate = ur ? `último resgate: ${inteiro(ur.pts)} pontos em ${ur.canal} às ${new Date(ur.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}${new Date(ur.em).toDateString() !== new Date(dados.agora).toDateString() ? ` de ${new Date(ur.em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}` : ''}` : '';
  const dono = principal && dados.contas.length > 1
    ? `bônus para ${principal.nick}${vinculadas.length ? ` · atenção: ${vinculadas.join(', ')} também vinculada` : ''}`
    : '';
  const textoDono = [dono, resgate].filter(Boolean).join(' · ');
  porTexto($('lives-dono'), textoDono);
  $('lives-dono').classList.toggle('lives-dono-alerta', vinculadas.length > 0);
}

function desenharConta() {
  const c = dados.contas.find((x) => x.nick === contaAtual);
  const semConta = !c;
  porOculto($('visor-vazio'), !semConta);
  for (const id of ['visor-destaque', 'feed']) porOculto($(id), semConta);
  $('ver-jogo').disabled = semConta;
  $('pausar').disabled = semConta;
  if (semConta) {
    porOculto($('cabeca-niveis'), true);
    $('titulo-conta').removeAttribute('translate'); // o texto é do hub, não um nick
    porTexto($('titulo-conta'), 'Nenhuma conta');
    porTexto($('situacao'), '');
    $('luz').className = 'luz';
    porTexto($('visor-mapa'), 'sem hunt');
    return;
  }
  porAtributo($('titulo-conta'), 'translate', 'no'); // nick não se traduz
  porTexto($('titulo-conta'), c.nick);
  porOculto($('selo-principal'), !(c.principal && dados.contas.length > 1));
  desenharSeloVip(c);
  porTexto($('situacao'), c.rotulo + (c.motivo && c.status !== 'online' ? `: ${c.motivo}` : ''));
  desenharNiveisDoCabecalho(c);
  $('luz').className = `luz ${classeDe(c.status)}`;
  porTexto($('visor-mapa'), c.mapa ? c.mapa.replace(/-/g, ' ') : 'escolha uma hunt no jogo');
  porTexto($('visor-relogio'), new Date(dados.agora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));

  const jogoAberto = jogosAbertos().includes(c.nick);
  porOculto($('zoom-jogo'), !jogoAberto);
  // Expandido vale para o jogo desta conta: na aba de outra a tela volta ao normal, e na volta ele reabre grande.
  if (jogoExpandido && !jogosAbertos().includes(jogoExpandido)) jogoExpandido = null;
  mostrarExpandido(jogoAberto && jogoExpandido === c.nick && !visaoGeral);
  $('visor').classList.toggle('jogo-aberto', jogoAberto);
  porTexto($('ver-jogo'), jogoAberto ? 'Voltar à telinha' : 'Ver o jogo');
  const pausada = ['pausada', 'aberta-em-outro-lugar', 'parada'].includes(c.status);
  porTexto($('pausar'), pausada ? 'Retomar' : 'Pausar');
  $('pausar').disabled = jogoAberto;
  porTexto($('dica'), jogoAberto
    ? 'Jogo aberto: conexão leve pausada até você voltar.'
    : c.status === 'aberta-em-outro-lugar' ? 'Feche o jogo no navegador e aperte Retomar.'
    : c.status === 'sem-nick' ? 'Sem personagem: crie o nick em Ver o jogo.'
    : c.status === 'excluida' ? 'Conta excluída no jogo. Remova em Menu › Conta.'
    : c.status === 'sessao-invalida' ? 'Sessão vencida: entre de novo em Adicionar.'
    : (c.extras?.semAbatesMin ?? 0) >= 10 && c.status === 'online' ? `Sem abates há ${inteiro(c.extras.semAbatesMin)} min: confira em Ver o jogo.`
    : c.termosPendentes ? 'Termos de Uso novos: aceite em Ver o jogo.'
    : c.avisoGuerra ?? '');
  $('dica').classList.toggle('dica-alerta', !jogoAberto && !!(c.termosPendentes || c.avisoGuerra || ((c.extras?.semAbatesMin ?? 0) >= 10 && c.status === 'online')) && !['aberta-em-outro-lugar', 'sem-nick', 'excluida', 'sessao-invalida'].includes(c.status));

  const r = c.ritmo ?? {};
  porTexto($('r-xpt'), num(r.xpTreinadorH));
  porTexto($('r-xpp'), num(r.xpPokemonH));
  porTexto($('r-ouro'), num(r.ouroH));
  const cu = c.extras?.custos;
  const unOuro = cu?.lucroH != null && cu.custo > 0 ? `${num(cu.lucroH)} de lucro` : '';
  porTexto($('r-ouro-un'), unOuro);
  porAtributo($('r-ouro-un'), 'title', cu?.custo > 0 ? `Custo: ${num(cu.custoH)} por hora em bolas, poções e revives` : '');
  porTexto($('r-abates'), num(r.abatesH));
  const m = c.metricas ?? {};
  porTexto($('c-capturas'), num(m.capturas ?? 0));
  desenharEstoque(c);
  porTexto($('c-shiny'), `${num(m.shiniesVistos ?? 0)} / ${num(m.shinies ?? 0)}`);
  porTexto($('c-desmaios'), num(m.desmaios ?? 0));
  porTexto($('c-quedas'), num(c.quedas ?? 0));
  desenharBonus(c);
  desenharContaExtra(c);
  enviarLimitesDoVisor();
}

// Bônus de XP somado (com cada parte), o ritmo da conta (próximo nível, nível do pokémon, próxima hunt) e,
// quando houver, a hunt melhor que a de agora (a troca é sua, em Onde caçar).
const pctBonus = (v) => `${v >= 0 ? '+' : ''}${dec(v, Number.isInteger(v) ? 0 : 1)}%`;
function desenharContaExtra(c) {
  const e = c.extras ?? {};
  const partes = [];
  const b = e.bonusXp;
  if (b && (b.treinador > 0 || b.itens.length)) {
    // O total fica à vista; de onde vem cada parte, no título e na aba XP.
    const itens = b.itens.map((i) => `${i.nome} ${pctBonus(i.pct)}`).join('\n');
    partes.push(`<button type="button" class="bonus-total" data-aba="xp" title="${esc(itens)}"><b>${pctBonus(b.treinador)}</b> de XP${b.pokemon !== b.treinador ? ` <b>${pctBonus(b.pokemon)}</b> no pokémon` : ''}</button>`);
  }
  const r = e.ritmoConta;
  if (r) {
    const t = [];
    if (r.treinador != null) t.push(`Próximo nível em ~${esc(duracao(r.treinador))}`);
    if (r.pokemon != null && r.nomePokemon) t.push(`${esc(r.nomePokemon)} nível ${inteiro(r.nivelPokemon)} em ~${esc(duracao(r.pokemon))}`);
    if (r.proximaHunt) t.push(r.proximaHunt.horas != null ? `Próxima hunt (nível ${inteiro(r.proximaHunt.nivel)}) em ~${esc(duracao(r.proximaHunt.horas))}` : `Próxima hunt (nível ${inteiro(r.proximaHunt.nivel)}) quando subir de nível`);
    if (t.length) partes.push(`<div class="ritmo-conta">${t.slice(0, 2).map((x) => `<span>${x}</span>`).join('')}</div>`);
  }
  const h = e.huntMelhor;
  if (h) partes.push(`<button type="button" class="hunt-melhor" title="A hunt de agora é ${esc(h.atual)}. A troca é você quem faz, em Onde caçar.">${esc(h.nome)} rende +${inteiro(h.ganho)}% de XP</button>`);
  const el = $('conta-extra');
  porOculto(el, !partes.length);
  trocarHTML(el, partes.join(''));
}
$('conta-extra').addEventListener('click', (ev) => { if (ev.target.closest('.hunt-melhor')) abrirCaca('xp'); else if (ev.target.closest('.bonus-total')) abrirConta('xp'); });

const duracao = (h) => {
  if (h == null || !Number.isFinite(h)) return null;
  if (h >= 48) return `${Math.floor(h / 24)} dias`;
  const min = Math.round(h * 60);
  return min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`;
};
const horasMs = (ms) => duracao((ms ?? 0) / 3_600_000) ?? '0 min';

function nivelDoEstoque(el, horas) {
  el.classList.toggle('critico', horas != null && horas < 0.5);
  el.classList.toggle('baixo', horas != null && horas >= 0.5 && horas < 2);
}

// Rótulo com o selo "auto" quando o reabastecer está ligado para aquele item.
function selo(el, texto, auto, icone = '') {
  const html = `${icone}${esc(texto)}${auto ? '<span class="selo-auto" title="Reabastecer ligado: compra sozinho quando passa do limite">auto</span>' : ''}`;
  trocarHTML(el, html);
}

function desenharEstoque(c) {
  const e = c.extras?.estoque;
  const pocoes = e?.pocoes;
  const bolas = e?.bolas;
  porTexto($('e-pocoes'), e?.temEstoque ? num(pocoes?.qtd ?? 0) : '—');
  porTexto($('e-pocoes-dura'), pocoes?.horasRestantes != null ? `dura ~${duracao(pocoes.horasRestantes)}` : '');
  porAtributo($('estoque-pocoes'), 'title', pocoes?.gastoH > 0 ? `Gasta ${num(Math.round(pocoes.gastoH))} por hora` : '');
  selo($('estoque-pocoes').querySelector('.estoque-rotulo'), 'Poções', e?.autoPocao, e?.pocaoPrincipal ? icItem(e.pocaoPrincipal.id, 18) : '');
  nivelDoEstoque($('estoque-pocoes'), e?.autoPocao ? null : pocoes?.horasRestantes);
  selo($('e-bolas-nome'), e?.bolaPrincipal?.nome ?? 'Pokébolas', e?.autoBola, e?.bolaPrincipal ? icBola(e.bolaPrincipal.id, 18) : '');
  porTexto($('e-bolas'), e?.temEstoque ? num(bolas?.qtd ?? 0) : '—');
  porTexto($('e-bolas-dura'), bolas?.horasRestantes != null ? `dura ~${duracao(bolas.horasRestantes)}` : '');
  porAtributo($('estoque-bolas'), 'title', bolas?.gastoH > 0 ? `Gasta ${num(Math.round(bolas.gastoH))} por hora` : '');
  nivelDoEstoque($('estoque-bolas'), e?.autoBola ? null : bolas?.horasRestantes);
  const o = c.extras?.online;
  porTexto($('e-online'), o ? horasMs(o.hojeMs) : '—');
  porTexto($('e-online-sessao'), o ? `agora há ${horasMs(o.sessaoMs)}` : '');
}

// Níveis no cabeçalho: o treinador e o pokémon que está caçando, com a barra do nível atual.
function nivelPill({ classe, icone = '', rotulo, nivel, pct, titulo }) {
  const p = pct == null ? null : Math.round(pct * 1000) / 10;
  return `<div class="nivel-pill ${classe}" title="${esc(titulo)}">${icone}<span class="nivel-texto"><span class="nivel-rotulo">${esc(rotulo)}</span><span class="nivel-num"><small>Nv</small> ${inteiro(nivel)}</span></span>${p == null ? '' : `<span class="nivel-barra" aria-hidden="true"><span data-largura="${p}"></span></span>`}</div>`;
}
function desenharNiveisDoCabecalho(c) {
  const el = $('cabeca-niveis');
  const pk = c.ativo;
  if (c.nivel == null && !pk && c.ouro == null) { el.hidden = true; return; }
  porOculto(el, false);
  const pct = (v) => (v == null ? '' : ` · ${dec(v * 100, 1)}% do nível`);
  const partes = [];
  if (c.nivel != null) partes.push(nivelPill({ classe: 'treinador sem-ic', rotulo: 'Treinador', nivel: c.nivel, pct: c.nivelPct, titulo: `Treinador no nível ${inteiro(c.nivel)}${pct(c.nivelPct)}` }));
  if (pk?.nivel != null) partes.push(nivelPill({ classe: 'pokemon', icone: icPk([...(pk.looktypes ?? []), ltDoNome(pk.nome)], 26), rotulo: pk.nome ?? 'Pokémon', nivel: pk.nivel, pct: pk.pct, titulo: `${pk.nome ?? 'Pokémon'}${pk.shiny ? ' (shiny)' : ''}${pk.inicial ? ', o inicial,' : ''} caçando no nível ${inteiro(pk.nivel)}${pct(pk.pct)}` }));
  const carteira = carteiraDoCabecalho(c);
  if (carteira) partes.push(carteira);
  trocarHTML(el, partes.join(''));
  aplicarMedidas(el);
}
// Ouro, diamantes e gemas da conta, com quanto mudou desde que o hub abriu.
const compacto = (v) => {
  const n = Number(v) || 0;
  const a = Math.abs(n);
  if (a >= 1e9) return `${dec(n / 1e9, a >= 1e10 ? 1 : 2)} bi`;
  if (a >= 1e6) return `${dec(n / 1e6, a >= 1e7 ? 1 : 2)} mi`;
  if (a >= 1e4) return `${dec(n / 1e3, 1)} mil`;
  return inteiro(n);
};
function carteiraDoCabecalho(c) {
  if (c.ouro == null && c.gemas == null && c.diamantes == null) return '';
  const ini = c.moedasInicio ?? null;
  const item = (chave, rotulo, valor) => {
    if (valor == null) return '';
    const dif = ini && ini[chave] != null ? Number(valor) - Number(ini[chave]) : 0;
    const src = icones?.moedas?.[chave];
    const ic = src ? `<img class="moeda-ic" src="${esc(src)}" width="18" height="18" alt="" aria-hidden="true">` : '';
    const delta = dif ? `<small class="moeda-delta ${dif > 0 ? 'sobe' : 'desce'}">${dif > 0 ? '+' : '−'}${compacto(Math.abs(dif))}</small>` : '';
    const titulo = `${rotulo}: ${inteiro(valor)}${dif ? ` (${dif > 0 ? '+' : '−'}${inteiro(Math.abs(dif))} nesta abertura do hub)` : ''}`;
    return `<span class="moeda ${chave}" title="${esc(titulo)}">${ic}<span class="moeda-valor">${compacto(valor)}</span>${delta}</span>`;
  };
  return `<div class="carteira-pill" aria-label="Moedas da conta">${item('ouro', 'Ouro', c.ouro)}${item('diamantes', 'Diamantes', c.diamantes)}${item('gemas', 'Gemas', c.gemas)}</div>`;
}

// VIP da conta no cabeçalho: o da loja (que libera a bola automática) e o do Passe.
function desenharSeloVip(c) {
  const el = $('selo-vip');
  const v = c.vip;
  if (!v) { el.hidden = true; return; }
  porOculto(el, false);
  el.classList.toggle('ativo', !!v.ativo);
  const passe = v.passe?.ate ? minutosAte(v.passe.ate, dados.agora) : null;
  if (v.ativo) {
    porTexto(el, v.permanente ? 'VIP permanente' : `VIP · ${minutosAte(v.ate, dados.agora) ?? 'ativo'}`);
    porAtributo(el, 'title', `Conta VIP${v.permanente ? ' permanente' : v.ate ? ` até ${new Date(v.ate).toLocaleString('pt-BR')}` : ''}: bônus de XP e a bola automática liberados.${passe ? ` Passe Premium por mais ${passe}.` : ''}`);
  } else {
    porTexto(el, 'sem VIP');
    porAtributo(el, 'title', `Sem VIP: a bola automática fica bloqueada.${passe ? ` Passe Premium por mais ${passe}.` : ''}`);
  }
}

// Na tela principal, só o bônus das lives e o que já dá para pegar. O resto dos relógios fica a um clique.
function desenharBonus(c) {
  const agora = dados.agora;
  const chips = [];
  const resto = [];
  const premium = c.premiumAte ? minutosAte(c.premiumAte, agora) : null;
  if (premium) resto.push(`Passe Premium: ${premium}`);
  const nomes = { xp: 'XP', captura: 'Captura', shiny: 'Shiny' };
  for (const [plataforma, rotulo] of [['twitch', 'Twitch'], ['kick', 'Kick']]) {
    const l = c.lives?.[plataforma];
    if (!l) continue;
    let algum = false;
    for (const tipo of ['xp', 'captura', 'shiny']) {
      const resta = minutosAte(l.bonusAte[tipo], agora);
      if (resta) { algum = true; chips.push(`<span class="bonus-chip ${plataforma}" title="Bônus da ${rotulo}"><span class="sr">${rotulo}: </span>${nomes[tipo]} +${l.pct ?? 15}%, ${resta}</span>`); }
    }
    if (!algum && !l.vinculado) chips.push(`<span class="bonus-chip apagado">${rotulo} não vinculada no jogo</span>`);
  }
  for (const r of c.extras?.relogios ?? []) {
    if (['VIP'].includes(r.nome) || r.grupo === 'Lives') continue; // o VIP está no topo do aparelho e as lives já têm chip
    const nome = r.grupo === 'Chocadeira' ? r.nome.replace('Mystery Egg', 'Ovo') : r.nome;
    if (r.livre) { chips.push(`<button type="button" class="bonus-chip relogio pronto" data-aba="relogios" title="Chocadeira com vaga: dá para pôr um ovo">Chocadeira: ${esc(r.nome)}</button>`); continue; }
    if (r.pronto) { chips.push(`<button type="button" class="bonus-chip relogio pronto" data-aba="relogios" title="${esc(r.detalhe ?? '')}">${esc(nome.includes(':') ? nome : `${nome}: pronto`)}</button>`); continue; }
    const resta = r.ate ? minutosAte(r.ate, agora) : null;
    if (resta) resto.push(`${nome}: ${resta}`);
  }
  if (resto.length) chips.push(`<button type="button" class="bonus-chip relogio" data-aba="relogios" title="${esc(resto.join('\n'))}">+${resto.length} ${resto.length === 1 ? 'relógio' : 'relógios'}</button>`);
  trocarHTML($('bonus'), chips.join(''));
}

const QUALIDADES_TWITCH = [['160p', '160p'], ['360p', '360p'], ['480p', '480p'], ['720p', '720p'], ['maxima', 'Máxima']];
const assinaturaOpcoes = new Map();

function opcoesDoCanal(tela, l, oficiais) {
  const sel = tela.querySelector('.sel-canal');
  if (document.activeElement === sel) return; // não mexe enquanto você está escolhendo
  const lista = oficiais ?? [];
  const escolha = l?.escolha?.canal ?? 'auto';
  const fixoForaDoAr = !['auto', 'off'].includes(escolha) && !lista.some((o) => o.canal === escolha);
  const subs = dados.livesSubs?.[tela.dataset.plataforma] ?? [];
  const assinatura = JSON.stringify([lista.map((o) => o.canal), escolha, l?.canal, subs]);
  if (assinaturaOpcoes.get(sel) === assinatura) return;
  assinaturaOpcoes.set(sel, assinatura);
  const estrela = (c) => (subs.includes(c) ? '★ ' : '');
  const auto = l?.canal && escolha === 'auto' ? `Auto: ${estrela(l.canal)}${l.canal}` : 'Automático';
  sel.innerHTML = [
    `<option value="auto">${esc(auto)}</option>`,
    ...lista.map((o) => `<option value="${esc(o.canal)}">${esc(estrela(o.canal) + (o.nome || o.canal))}</option>`),
    fixoForaDoAr ? `<option value="${esc(escolha)}">${esc(escolha)} (fora do ar)</option>` : '',
    '<option value="off">Desligada</option>',
  ].join('');
  sel.value = escolha;
  porAtributo(sel, 'title', tela.dataset.plataforma === 'kick' && escolha === 'auto' ? 'No Automático da Kick, cada live abre depois de uma espera sorteada de 30 s a 2 min' : '');
}

// "1 min 05 s" / "42 s"
const emSegundos = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`);

function opcoesDeQualidade(tela, l) {
  const sel = tela.querySelector('.sel-qualidade');
  if (document.activeElement === sel) return;
  // Kick: o hub escolhe a qualidade no player dela (1.1.1); "Auto" deixa a Kick decidir.
  const kick = tela.dataset.plataforma === 'kick';
  if (!sel.options.length) sel.innerHTML = QUALIDADES_TWITCH.map(([v, t]) => `<option value="${v}">${kick && v === 'maxima' ? 'Auto' : t}</option>`).join('');
  sel.value = l?.escolha?.qualidade ?? '160p';
  porAtributo(sel, 'title', kick ? (l?.qualidadeKick && l.qualidadeKick !== 'auto' ? `Tocando em ${l.qualidadeKick}` : 'Em Auto, a Kick escolhe a qualidade') : '');
}

const relogio = (ms) => {
  if (ms == null) return null;
  const seg = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`;
};

function situacaoDaLive(l, nomePlataforma) {
  const extra = l.substituto ? ` <span class="aviso" title="A live que você escolheu saiu do ar; o hub volta para ela sozinho quando ela voltar">${esc(l.escolha.canal)} fora do ar</span>` : '';
  if (l.assistindo) return `<b>${esc(l.canal)}</b>${extra}`;
  if (l.problema) {
    const curto = l.logado === false ? `entre na ${nomePlataforma} pelo botão acima` : l.problema;
    return `<b>${esc(l.canal)}</b> <span class="aviso" title="${esc(l.problema)}">${esc(curto)}</span>`;
  }
  if (l.saldo == null) return `<b>${esc(l.canal)}</b>${extra} <span class="espera">${l.lido ? 'lendo o saldo…' : 'abrindo o chat…'}</span>`;
  const vivo = l.aoVivoAgora ? ' <span class="tempo-real" title="Pontos e baús chegam na hora, pelos avisos da própria Twitch">tempo real</span>' : '';
  const ganho = l.ultimoGanho && Date.now() - l.ultimoGanho.em < 90_000 ? ` <span class="ganho-recente">+${num(l.ultimoGanho.pts)}${l.ultimoGanho.motivo === 'CLAIM' ? ' baú' : ''}</span>` : '';
  return `<b>${esc(l.canal)}</b>${extra}${vivo}${ganho}`;
}

// Milhão para cima vai encurtado: os quatro números ficam numa linha só. O valor inteiro está na dica.
const numDaLive = (n) => (Math.abs(Number(n)) >= 1e6 ? compacto(n) : num(n));
// Os quatro números de cada live: saldo, farmado no hub, baús e quanto falta para os próximos pontos.
function pontosDaLive(tela, l) {
  const agora = Date.now();
  const v = (cls, html, titulo = '') => { const e = tela.querySelector(cls); trocarHTML(e, html); if (titulo || e.title) porAtributo(e, 'title', titulo); };
  const sub = (t) => (t ? `<small>${t}</small>` : '');
  if (!l?.canal) { ['.v-saldo', '.v-farmado', '.v-baus', '.v-proximos'].forEach((c) => v(c, '—')); return; }

  const ritmoTxt = l.pontosH == null ? '' : l.abaixo ? `<span class="ritmo-baixo">${num(l.pontosH)}/h de ${num(l.esperadoH)}</span>` : `${num(l.pontosH)}/h`;
  const esperado = l.esperadoH ? ` Esperado: ${num(l.esperadoH)} por hora${l.plataforma === 'twitch' ? (l.comBau ? ' (assistir + baú)' : ' (só assistir, baú automático desligado)') : ' (+10 a cada 5 min)'}.` : '';
  v('.v-saldo', l.saldo == null ? '—' : `${l.saldoExato ? '' : '≈'}${numDaLive(l.saldo)}${sub(ritmoTxt)}`,
    l.saldo == null ? '' : `${l.saldoExato ? `Saldo exato desta live: ${num(l.saldo)}.` : 'A página só mostrou o número arredondado nesta leitura.'}${l.pontosH != null ? ` Ritmo da última hora: ${num(l.pontosH)}/h.` : ''}${esperado}${l.abaixo ? ` Está em ${Math.round(l.abaixo.pct * 100)}% do esperado.` : ''}`);
  v('.v-farmado', `+${numDaLive(l.farmado)}${sub(`sessão +${numDaLive(l.farmadoSessao)}`)}`,
    'Pontos ganhos com o hub aberto');

  if (l.plataforma === 'twitch') {
    v('.v-baus', `${num(l.baus)}${sub(`sessão ${num(l.bausSessao)}`)}`, 'Baús pegos nesta live, pelo hub ou por você');
    const pontos = relogio(l.proximosPontosEm ? l.proximosPontosEm - agora : null);
    const bau = l.bauPronto ? 'pronto' : l.proximoBauEm ? relogio(l.proximoBauEm - agora) : 'em breve';
    porTexto(tela.querySelector('.r-proximos'), 'Próximos');
    v('.v-proximos', `${l.estimado ? '~' : ''}${pontos ?? '—'}${sub(`baú ${bau}`)}`,
      l.estimado ? 'Estimativa: +10 a cada 5 min, baú a cada 15 min'
        : '+10 a cada 5 min, baú a cada 15 min');
  } else {
    v('.v-baus', '—', 'A Kick não tem baú de bônus');
    const leitura = relogio(l.proximaLeituraEm ? l.proximaLeituraEm - agora : null);
    porTexto(tela.querySelector('.r-proximos'), 'Leitura em');
    v('.v-proximos', `${leitura ?? 'em breve'}${sub(l.leve ? 'a cada 3 min' : 'a cada 1 min')}`,
      `A Kick dá +10 a cada 5 min (120 por hora).`);
  }
}

const NOME_BONUS = { xp: 'XP', captura: 'Captura', shiny: 'Shiny' };
// Os bônus do PokeIdle que esta live paga: custo, se já dá para resgatar e, se não, em quanto tempo.
function bonusDaLive(tela, l) {
  const el = tela.querySelector('.tela-bonus');
  const lista = l?.canal ? l.resgate ?? [] : [];
  if (!lista.length) { trocarHTML(el, ''); tela.querySelector('.resgatar').classList.remove('pode'); return; }
  const agora = Date.now();
  let algumPronto = false;
  const minutos = l.minutosDoBonus ?? 60;
  const tempoDe = (vezes) => duracao((vezes * minutos) / 60);
  trocarHTML(el, lista.map((r) => {
    const nome = `${NOME_BONUS[r.tipo] ?? r.tipo} ${num(r.custo)}`;
    const ativo = r.ativoAte ? ` · ativo ${minutosAte(r.ativoAte, agora) ?? ''}` : '';
    // Pacotes de horas (um resgate só, pelo preço vezes as horas): o maior que o saldo já paga e a lista no título.
    const pacotes = (r.pacotes ?? []).length ? ` Pacotes: ${r.pacotes.map((p) => `${tempoDe(p.vezes)} por ${num(p.custo)}${p.pronto ? ' (dá)' : ''}`).join(' · ')}.` : '';
    const maior = r.maiorPronto ? ` · dá ${tempoDe(r.maiorPronto.vezes)}` : '';
    if (r.pronto) {
      if (!r.ativoAte) algumPronto = true;
      return `<span class="bonus-live pronto" title="Já dá para resgatar este bônus (${minutos} min de +${l.pctDoBonus ?? ''}%).${esc(pacotes)} O resgate é você quem faz, em Resgatar.">✓ ${esc(nome)}${esc(maior)}${ativo}</span>`;
    }
    const quando = r.horas == null ? (l.saldo == null ? 'lendo saldo' : 'medindo ritmo') : `${r.estimado ? '~' : ''}${duracao(r.horas)}`;
    return `<span class="bonus-live${r.ativoAte ? ' ativo' : ''}" title="Faltam ${num(Math.max(0, r.custo - (l.saldo ?? 0)))} pontos${r.estimado ? ` (estimado pelo ritmo esperado${l.esperadoH ? `: ${num(l.esperadoH)} por hora` : ''})` : ' (pelo ritmo medido na última hora)'}.${esc(pacotes)}">${esc(nome)}${r.horas == null ? ': ' : ' em '}${esc(quando)}${ativo}</span>`;
  }).join(''));
  tela.querySelector('.resgatar').classList.toggle('pode', algumPronto);
}

function desenharLives() {
  const lives = dados.lives ?? [];
  const tw = $('entrar-twitch');
  const kk = $('entrar-kick');
  tw.dataset.ok = String(!!dados.livesLogado?.twitch);
  kk.dataset.ok = String(!!dados.livesLogado?.kick);
  porTexto(tw, dados.livesLogado?.twitch ? 'Twitch conectada' : 'Entrar na Twitch');
  porTexto(kk, dados.livesLogado?.kick ? 'Kick conectada' : 'Entrar na Kick');
  const ligadas = dados.livesLigadas === true;
  // Ponto âmbar no ⚙ quando as lives estão ligadas e falta entrar numa plataforma.
  const falta = ligadas && (dados.livesLogado?.twitch === false || dados.livesLogado?.kick === false);
  porOculto($('lives-opcoes-alerta'), !falta);
  porAtributo($('lives-opcoes-botao'), 'title', falta ? 'Falta entrar na Twitch ou na Kick' : '');
  $('titulo-lives').closest('.coluna-lives').dataset.ligadas = String(ligadas);
  porAtributo($('lives-ligadas'), 'aria-pressed', String(ligadas));
  porTexto($('lives-ligadas-rotulo'), ligadas ? 'Lives ligadas' : 'Lives desligadas');
  porOculto($('lives-desligadas'), ligadas);
  if (document.activeElement !== $('bau') && !$('aviso-bau').open) $('bau').checked = dados.pegarBau === true;
  porAtributo($('modo-leve'), 'aria-pressed', String(!!dados.modoLeve));
  porAtributo($('sem-imagem'), 'aria-pressed', String(dados.mostrarVideo === false));

  document.querySelectorAll('.tela').forEach((tela, i) => {
    const l = lives[i];
    const plataforma = tela.dataset.plataforma;
    const nomePlataforma = plataforma === 'twitch' ? 'Twitch' : 'Kick';
    opcoesDoCanal(tela, l, dados.oficiais?.[plataforma]);
    opcoesDeQualidade(tela, l);
    const video = tela.querySelector('.tela-video');
    const situacao = tela.querySelector('.tela-situacao');
    tela.querySelector('.resgatar').disabled = !l?.canal;
    tela.querySelector('.assistir').disabled = !l?.canal;
    porTexto(tela.querySelector('.assistir'), l?.assistindo ? 'Ver janela' : 'Assistir');
    // Lives sem imagem: "Ver vídeo" ao lado do nome da live; com o vídeo aberto, "Esconder vídeo" no mesmo lugar.
    const semImagem = dados.mostrarVideo === false && !!l?.canal && !l?.assistindo;
    porOculto(tela.querySelector('.ver-video'), !semImagem || !!l?.verVideo);
    porOculto(tela.querySelector('.esconder-video'), !semImagem || !l?.verVideo);
    const sub = tela.querySelector('.sub');
    porAtributo(sub, 'aria-pressed', String(!!l?.sub));
    porAtributo(sub, 'aria-label', l?.sub ? `Você é sub em ${l?.canal}: clique para desmarcar` : `Marcar: sou sub em ${l?.canal ?? 'este canal'}`);
    pontosDaLive(tela, l);
    bonusDaLive(tela, l);
    if (!l?.canal) {
      tela.dataset.ocupada = 'false';
      tela.dataset.vazia = 'true';
      tela.dataset.semVideo = 'false';
      tela.dataset.janela = 'false';
      const escolha = l?.escolha?.canal ?? 'off';
      textoDoVideo(video, l?.espera ? `Abrindo ${l.espera.canal} em ${emSegundos(l.espera.emS)} (espera do Automático da Kick).`
        : escolha === 'off' ? 'Desligada.' : !dados.contas.length
          ? 'As lives aparecem depois que a conta entra.' : `Nenhuma live oficial da ${nomePlataforma} livre agora.`);
      trocarHTML(situacao, '');
      return;
    }
    tela.dataset.vazia = 'false';
    const semVideo = !l.assistindo && l.video === false;
    tela.dataset.semVideo = String(semVideo);
    tela.dataset.ocupada = l.assistindo || semVideo ? 'false' : 'true';
    tela.dataset.janela = String(!!l.assistindo);
    textoDoVideo(video, l.assistindo ? 'Aberta em outra janela, com som.' : '');
    trocarHTML(situacao, situacaoDaLive(l, nomePlataforma));
  });
  const n = lives.filter((l) => l.canal).length;
  porTexto($('lives-nota'), n
    ? 'Cada plataforma paga pontos em 2 lives por vez.'
    : 'Abre sozinho as lives oficiais no ar, ou a que você escolher.');
  porOculto($('lives-nota-video'), !n || dados.mostrarVideo !== false);
  ajustarVideos();
  enviarLimitesDasLives();
}

// Texto da área do vídeo (telinha vazia ou aberta numa janela).
function textoDoVideo(video, texto) {
  const span = video.querySelector('.tela-video-texto');
  porTexto(span, texto);
}

// As quatro lives ficam sempre à vista. O espaço decide como: do plano mais folgado para o mais apertado, vale o
// primeiro em que as quatro cabem; o que sobrar de altura vai para o vídeo. As páginas só entram se nem o último couber.
//   folgada: vídeo em cima, tudo embaixo · compacta: o mesmo, em menos linhas · lista: vídeo pequeno à esquerda.
const PLANOS_LIVES = [
  { nome: 'folgada', video: 200, larguraMin: 440 },
  { nome: 'compacta', video: 150, larguraMin: 440 },
  { nome: 'lista', lado: 150, larguraMin: 0 },
  { nome: 'minima', lado: 118, larguraMin: 0 },
];
let planoLives = { chave: '', i: 0, cabe: true };
function ajustarVideos() {
  const coluna = document.querySelector('.coluna-lives');
  if (coluna.dataset.ligadas !== 'true' || !coluna.clientHeight) return;
  const telas = [...$('lives-grade').querySelectorAll('.tela')];
  const outras = $('lives-outras');
  const chave = [coluna.clientWidth, coluna.clientHeight, outras.open, outras.hidden,
    ...telas.map((t) => [t.dataset.vazia, t.dataset.semVideo, t.dataset.janela, t.querySelectorAll('.tela-bonus > *').length].join())].join('|');
  const mesma = chave === planoLives.chave;
  if (mesma && (!planoLives.cabe || coluna.scrollHeight <= coluna.clientHeight + 1)) return;
  const comVideo = (t) => t.dataset.vazia !== 'true' && t.dataset.semVideo !== 'true' && t.dataset.janela !== 'true';
  const estilo = getComputedStyle(coluna);
  coluna.querySelectorAll('.pg-fora').forEach((x) => x.classList.remove('pg-fora'));
  coluna.scrollTop = 0;
  // Altura que sobra (ou falta, se negativa) com as quatro à vista e a linha "Lives nas outras contas".
  const sobra = () => {
    const c = coluna.getBoundingClientRect();
    const grade = $('lives-grade').getBoundingClientRect().bottom;
    // Aberta, a lista das outras contas pode ir para outra página: só a linha dela precisa caber.
    const fim = !outras.getClientRects().length ? grade
      : outras.open ? outras.querySelector('summary').getBoundingClientRect().bottom + 12
        : outras.getBoundingClientRect().bottom;
    return c.top + coluna.clientTop + coluna.clientHeight - parseFloat(estilo.paddingBottom) - fim;
  };
  let i = mesma ? planoLives.i : 0;
  let resto = 0;
  for (; i < PLANOS_LIVES.length; i++) {
    const p = PLANOS_LIVES[i];
    if (coluna.clientWidth < p.larguraMin && i < PLANOS_LIVES.length - 1) continue;
    coluna.dataset.plano = p.nome;
    coluna.style.setProperty('--video-lista', `${p.lado ?? 150}px`);
    for (const t of telas) t.querySelector('.tela-video').style.width = p.video && comVideo(t) ? `${p.video}px` : '';
    resto = sobra();
    if (resto >= 0) break;
  }
  const cabe = i < PLANOS_LIVES.length;
  if (!cabe) i = PLANOS_LIVES.length - 1;
  const minimo = PLANOS_LIVES[i].video;
  if (cabe && minimo) {
    const fileiras = [telas.slice(0, 2), telas.slice(2, 4)].filter((f) => f.some(comVideo));
    const largura = minimo + Math.floor((resto / Math.max(1, fileiras.length)) * 16 / 9) - 1;
    for (const t of fileiras.flat()) if (comVideo(t)) t.querySelector('.tela-video').style.width = largura >= t.clientWidth - 1 ? '' : `${largura}px`;
  }
  // Na lista, o vídeo cresce até a altura que sobra (e deixa 300 px para os números).
  const { lado } = PLANOS_LIVES[i];
  if (cabe && lado && resto > 12) {
    const alturaDe = () => telas.find(comVideo)?.offsetHeight ?? 0;
    const linhas = Math.ceil(telas.length / getComputedStyle($('lives-grade')).gridTemplateColumns.split(' ').length);
    const maior = Math.min(Math.floor((alturaDe() + resto / linhas - 10) * 16 / 9), (telas.find(comVideo)?.clientWidth ?? 0) - 310, 360);
    if (maior > lado) coluna.style.setProperty('--video-lista', `${maior}px`);
  }
  planoLives = { chave, i, cabe };
  requestAnimationFrame(() => coluna.paginador?.pedir());
}

document.querySelectorAll('.tela').forEach((tela, i) => {
  tela.querySelector('.sel-canal').addEventListener('change', (ev) => {
    assinaturaOpcoes.delete(ev.target);
    window.hub.escolherLive(i, { canal: ev.target.value });
    ev.target.blur();
  });
  tela.querySelector('.resgatar').addEventListener('click', () => window.hub.resgatar(i));
  tela.querySelector('.sub').addEventListener('click', async (ev) => {
    const botao = ev.currentTarget; // depois do await o evento já não tem currentTarget
    const l = dados.lives?.[i];
    if (!l?.canal) return;
    await window.hub.marcarSub(tela.dataset.plataforma, l.canal, !l.sub);
    l.sub = !l.sub;
    const lista = new Set(dados.livesSubs?.[tela.dataset.plataforma] ?? []);
    if (l.sub) lista.add(l.canal); else lista.delete(l.canal);
    dados.livesSubs = { ...dados.livesSubs, [tela.dataset.plataforma]: [...lista] };
    desenharLives();
    botao.focus();
  });
  tela.querySelector('.assistir').addEventListener('click', () => window.hub.assistirLive(i));
  const alternarVideo = async (ver) => {
    const r = await window.hub.verVideo(i, ver);
    if (dados.lives?.[i]) { dados.lives[i].verVideo = !!r; dados.lives[i].video = dados.mostrarVideo !== false || !!r; }
    desenharLives();
    tela.querySelector(r ? '.esconder-video' : '.ver-video').focus();
  };
  tela.querySelector('.ver-video').addEventListener('click', () => alternarVideo(true));
  tela.querySelector('.esconder-video').addEventListener('click', () => alternarVideo(false));
  tela.querySelector('.sel-qualidade').addEventListener('change', (ev) => {
    window.hub.escolherLive(i, { qualidade: ev.target.value });
    ev.target.blur();
  });
});

function desenharRegistro() {
  if ($('registro').open && digitandoFiltro($('registro'))) return; // não mexe na lista enquanto você digita no filtro
  trocarHTML($('guardiao'), (dados.guardiao ?? []).slice(0, 20).map((g) =>
    `<tr><td>${esc(g.em.slice(11, 19))}</td><td>${esc(g.nick)}</td><td>${esc(g.tipo)}</td><td class="${g.ok ? 'liberado' : 'barrado'}">${g.ok ? 'liberado' : 'barrado'}</td><td>${esc(g.motivo)}</td></tr>`).join('')
    || '<tr><td colspan="5">Nenhum comando ainda.</td></tr>');
  const ultimo = dados.registros?.[0];
  porTexto($('rodape-ultimo'), ultimo ? `${new Date(ultimo.slice(0, 24)).toLocaleTimeString('pt-BR')} · ${ultimo.slice(25)}` : '');
  if (!$('registro').open) return; // a lista longa só é montada com o registro aberto
  trocarHTML($('log'), (dados.registros ?? []).map((l) => `<li><time>${esc(new Date(l.slice(0, 24)).toLocaleTimeString('pt-BR'))}</time> ${esc(l.slice(25))}</li>`).join(''));
  ligarLista($('log'), 'registro:log');
  ligarTabela($('guardiao').closest('table'), 'registro:guardiao', { minFiltro: 8, rotulo: 'Filtrar comandos' });
}

// ---------- posição das telas nativas (jogo e lives) ----------
// Caixa de um elemento recortada pela área visível da coluna (a coluna pode rolar em janela baixa).
const caixa = (el) => {
  const r = el.getBoundingClientRect();
  const coluna = el.closest('.coluna-conta, .coluna-lives');
  if (!coluna || document.body.classList.contains('jogo-expandido')) return { x: r.x, y: r.y, width: r.width, height: r.height };
  const c = coluna.getBoundingClientRect();
  const topo = Math.max(r.top, c.top);
  const baixo = Math.min(r.bottom, c.bottom);
  const altura = baixo - topo;
  return altura < 40 ? { x: r.x, y: r.y, width: 0, height: 0 } : { x: r.x, y: topo, width: r.width, height: altura };
};

// Contas com a tela do jogo aberta no hub.
const jogosAbertos = () => dados?.visores ?? [];
let ultimoVisor = '';
// Diz ao hub onde fica cada jogo aberto. Quem não está na lista (a conta de outra aba) fica aberto, só que escondido:
// o jogo é uma janela por cima da página, e sem isto ele cobriria a tela da outra conta.
function enviarLimitesDoVisor() {
  let mapa = {};
  if (window.jogosLado?.ligado()) mapa = window.jogosLado.posicoes();
  else if (!visaoGeral && contaAtual && jogosAbertos().includes(contaAtual)) {
    const r = caixa($('visor'));
    const borda = 6;
    mapa[contaAtual] = { x: r.x + borda, y: r.y + borda, width: r.width - 2 * borda, height: r.height - 2 * borda };
  }
  const assinatura = JSON.stringify(mapa) + jogosAbertos().join();
  if (assinatura === ultimoVisor) return; // só reposiciona a tela do jogo quando ela muda de lugar
  ultimoVisor = assinatura;
  window.hub.posicionarJogo(mapa);
}

// Telinhas das lives: a caixa inteira do vídeo e o recorte visível dentro da coluna. O hub põe o vídeo numa
// moldura do tamanho do recorte, então o que passa da borda é cortado sem espremer a página da live.
const caixaComCorte = (el) => {
  const r = el.getBoundingClientRect();
  const inteira = { x: r.x, y: r.y, width: r.width, height: r.height };
  const coluna = el.closest('.coluna-lives');
  if (!coluna) return { ...inteira, corte: inteira };
  const c = coluna.getBoundingClientRect();
  const x = Math.max(r.left, c.left);
  const y = Math.max(r.top, c.top);
  const w = Math.min(r.right, c.right) - x;
  const h = Math.min(r.bottom, c.bottom) - y;
  return { ...inteira, corte: w < 30 || h < 30 ? { x, y, width: 0, height: 0 } : { x, y, width: w, height: h } };
};

let ultimosLimites = '';
function enviarLimitesDasLives() {
  const limites = {};
  document.querySelectorAll('.tela').forEach((tela, i) => {
    if (tela.dataset.ocupada === 'true') limites[i] = caixaComCorte(tela.querySelector('.tela-video'));
  });
  const assinatura = JSON.stringify(limites);
  if (assinatura === ultimosLimites) return;
  ultimosLimites = assinatura;
  window.hub.posicionarLives(limites);
}

new ResizeObserver(() => {
  ultimosLimites = '';
  if (dados) {
    enviarLimitesDasLives();
    enviarLimitesDoVisor();
  }
}).observe(document.body);
// Qualquer coisa que muda de altura na coluna das lives (um bônus que aparece, um texto que quebra, a janela
// que muda) reposiciona as telinhas no próximo quadro, sem esperar a atualização de 1 s.
let quadroLives = 0;
const observadorLives = new ResizeObserver(() => {
  if (quadroLives || !dados) return;
  quadroLives = requestAnimationFrame(() => {
    quadroLives = 0;
    ajustarVideos();
    enviarLimitesDasLives();
  });
});
for (const el of [document.querySelector('.coluna-lives'), document.querySelector('.lives-cabeca'), $('lives-grade'), $('lives-desligadas'), ...document.querySelectorAll('.tela')]) observadorLives.observe(el);
function abrirRegistro() {
  if ($('registro').open) return;
  window.hub.sobreposicao(true);
  $('registro').showModal();
  window.hub.visao({ registro: true }); // a lista longa e o Guardião só vêm com o registro aberto
  desenharRegistro();
}
$('abrir-registro').addEventListener('click', abrirRegistro);
$('registro-fechar').addEventListener('click', () => $('registro').close());
$('registro').addEventListener('close', () => { window.hub.sobreposicao(false); window.hub.visao({ registro: false }); });
// Telas nativas (jogo e lives) acompanham a página quando a coluna rola em janela baixa.
document.querySelectorAll('.coluna-conta, .coluna-lives').forEach((c) => c.addEventListener('scroll', () => {
  ultimosLimites = '';
  enviarLimitesDasLives();
  enviarLimitesDoVisor();
}, { passive: true }));

// ---------- ações ----------
$('contas').addEventListener('click', (ev) => {
  const b = ev.target.closest('.conta-aba');
  if (!b) return;
  // O número em cima da aba abre a Atividade só com os avisos daquela conta.
  const selo = ev.target.closest('[data-atividade-nick]');
  if (selo) abrirAtividade(selo.dataset.atividadeNick);
  contaAtual = b.dataset.nick;
  if (document.querySelector('.principal').classList.contains('so-lives')) mostrarSoLives(false);
  // Com os jogos lado a lado, a aba amplia o da conta; nos cartões, abre a tela dela.
  if (window.jogosLado.ligado()) window.jogosLado.ampliar(contaAtual);
  else if (visaoGeral) ligarVisaoGeral(false);
  window.hub.verContaNaAtividade(contaAtual);
  desenharTopo();
  desenharConta();
  desenharFeed();
});

// Adicionar conta (1.2): antes de abrir o login, confirma o Grupo de Vínculo e o total de 4 contas.
$('adicionar').addEventListener('click', () => {
  $('vinculo-sim').checked = false;
  $('vinculo-ok').disabled = true;
  const n = dados?.contas?.length ?? 0;
  $('vinculo-total').textContent = `Somando o PC e o celular. No hub agora: ${n} de 4.`;
  abrirDialogo($('vinculo'));
});

$('parar').addEventListener('click', () => (dados?.parado ? window.hub.liberar() : window.hub.pararTudo()));

// Desligar o hub inteiro: dois cliques (o primeiro pede confirmação por 5 s).
let desligarTimer = null;
$('desligar').addEventListener('click', () => {
  const b = $('desligar');
  if (b.dataset.confirmar === '1') {
    clearTimeout(desligarTimer);
    $('desligar-texto').textContent = 'Desligando…';
    b.disabled = true;
    window.hub.desligar();
    return;
  }
  b.dataset.confirmar = '1';
  $('desligar-texto').textContent = 'Desligar tudo?';
  b.setAttribute('aria-label', 'Confirmar: desligar o hub');
  desligarTimer = setTimeout(() => {
    b.dataset.confirmar = '';
    $('desligar-texto').textContent = '';
    b.setAttribute('aria-label', 'Desligar o hub');
  }, 5000);
});

$('pausar').addEventListener('click', () => {
  const c = dados?.contas.find((x) => x.nick === contaAtual);
  if (!c) return;
  if (['pausada', 'aberta-em-outro-lugar', 'parada'].includes(c.status)) window.hub.retomar(c.nick);
  else window.hub.pausar(c.nick);
});

$('ver-jogo').addEventListener('click', async () => {
  const nick = contaAtual;
  if (!nick) return;
  const fechar = jogosAbertos().includes(nick);
  // A tela já muda no clique: a confirmação do hub chega em até 1 s.
  dados.visores = fechar ? jogosAbertos().filter((n) => n !== nick) : [nick];
  desenharTopo();
  desenharConta();
  if (fechar) { await window.hub.fecharJogo(nick); return; }
  const abriu = window.hub.verJogo(nick);
  mostrarZoom();
  if (!(await abriu)) { dados.visores = jogosAbertos().filter((n) => n !== nick); desenharConta(); }
});

$('entrar-twitch').addEventListener('click', () => window.hub.entrarLive('twitch'));
$('entrar-kick').addEventListener('click', () => window.hub.entrarLive('kick'));
// Ligar o baú automático pede confirmação (risco para a conta da Twitch); desligar é direto.
$('bau').addEventListener('change', (ev) => {
  if (!ev.target.checked) { window.hub.pegarBau(false); return; }
  ev.target.checked = false;
  window.hub.sobreposicao(true);
  $('aviso-bau').showModal();
  $('aviso-bau-cancelar').focus();
});
$('aviso-bau').addEventListener('close', () => window.hub.sobreposicao(false));
$('aviso-bau-cancelar').addEventListener('click', () => $('aviso-bau').close());
$('aviso-bau-ligar').addEventListener('click', async () => {
  $('aviso-bau').close();
  $('bau').checked = await window.hub.pegarBau(true);
});
// ⚙ Opções das lives: entrar na Twitch/Kick, modo leve e baú. As telinhas ficam acima da página, então
// somem enquanto o menu está aberto.
const opcoesBotao = $('lives-opcoes-botao');
const opcoesMenu = $('lives-opcoes');
function opcoesLives(aberto) {
  if (opcoesMenu.hidden === !aberto) return;
  opcoesMenu.hidden = !aberto;
  opcoesBotao.setAttribute('aria-expanded', String(aberto));
  window.hub.sobreposicao(aberto || !!document.querySelector('dialog[open]')); // um aviso aberto continua cobrindo
  if (aberto) opcoesMenu.querySelector('button')?.focus();
}
opcoesBotao.addEventListener('click', () => opcoesLives(opcoesMenu.hidden));
document.addEventListener('click', (e) => { if (!opcoesMenu.hidden && !e.target.closest('.lives-opcoes') && !e.target.closest('dialog')) opcoesLives(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !opcoesMenu.hidden && !document.querySelector('dialog[open]')) { opcoesLives(false); opcoesBotao.focus(); } });
for (const id of ['entrar-twitch', 'entrar-kick']) $(id).addEventListener('click', () => opcoesLives(false));
$('bau').addEventListener('change', () => setTimeout(() => opcoesLives(false), 0)); // o aviso do baú abre por cima

// Ligar as lives pede confirmação (termos da Twitch e da Kick); desligar é direto.
async function ligarLives(ligar) {
  dados.livesLigadas = await window.hub.ligarLives(ligar);
  desenharLives();
}
function pedirLigarLives() {
  window.hub.sobreposicao(true);
  $('aviso-lives').showModal();
  $('aviso-lives-cancelar').focus();
}
$('lives-ligadas').addEventListener('click', () => {
  if (dados.livesLigadas === true) ligarLives(false);
  else pedirLigarLives();
});
$('lives-ligar').addEventListener('click', pedirLigarLives);
$('aviso-lives').addEventListener('close', () => window.hub.sobreposicao(false));
$('aviso-lives-cancelar').addEventListener('click', () => $('aviso-lives').close());
$('aviso-lives-ligar').addEventListener('click', async () => {
  $('aviso-lives').close();
  await ligarLives(true);
});
$('sem-imagem').addEventListener('click', async (ev) => {
  const semImagem = ev.currentTarget.getAttribute('aria-pressed') !== 'true';
  ev.currentTarget.setAttribute('aria-pressed', String(semImagem));
  dados.mostrarVideo = await window.hub.mostrarVideo(!semImagem);
  for (const l of dados.lives ?? []) { if (dados.mostrarVideo) l.video = true; else { l.verVideo = false; l.video = false; } }
  desenharLives();
});
$('modo-leve').addEventListener('click', async (ev) => {
  const ligar = ev.currentTarget.getAttribute('aria-pressed') !== 'true';
  ev.currentTarget.setAttribute('aria-pressed', String(ligar));
  await window.hub.modoLeve(ligar);
});

// ---------- Onde caçar ----------
const caca = $('caca');
let cacaOrdem = 'xp';
let cacaPedido = 0;
let cacaPokemons = [];
const inteiro = (v) => (v == null || !Number.isFinite(v) ? '—' : Math.round(v).toLocaleString('pt-BR'));
const segundos = (v) => (v == null ? '—' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} s`);
const pct = (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100).toLocaleString('pt-BR')}%`;
const TIPO_PT = { NORMAL: 'Normal', FIRE: 'Fogo', WATER: 'Água', GRASS: 'Planta', ELECTRIC: 'Elétrico', ICE: 'Gelo', FIGHTING: 'Lutador', POISON: 'Venenoso', GROUND: 'Terrestre', FLYING: 'Voador', PSYCHIC: 'Psíquico', BUG: 'Inseto', ROCK: 'Pedra', GHOST: 'Fantasma', DRAGON: 'Dragão', DARK: 'Sombrio', STEEL: 'Aço', FAIRY: 'Fada' };

function estadoDaCaca(texto, progresso = null) {
  $('caca-linhas').innerHTML = `<tr><td colspan="${cacaOrdem === 'outland' ? 12 : 11}"><div class="caca-estado">${esc(texto)}${progresso != null ? '<div class="caca-barra"><span></span></div>' : ''}</div></td></tr>`;
  const barra = document.querySelector('.caca-barra span');
  if (barra) barra.style.width = `${Math.round((progresso ?? 0) * 100)}%`;
}

function umShinyACada(shinyH) {
  if (!shinyH || !(shinyH > 0)) return '—';
  const h = 1 / shinyH;
  return h >= 48 ? `1 a cada ${inteiro(h / 24)} dias` : `1 a cada ${inteiro(h)} h`;
}

function risco(l) {
  if (l.umHit) return `<span class="risco-alto" title="Um golpe dele pode tirar todo o seu HP">morre ~${inteiro(l.mortesH)}/h</span>`;
  if (l.riscoPct >= 0.5) return `<span class="aviso" title="O pior golpe dele tira essa parte do seu HP">golpe de ${Math.round(l.riscoPct * 100)}% do HP</span>`;
  return '<span class="risco-ok">seguro</span>';
}

// Outland: drops raros por hora/dia ("1 a cada").
function aCada(porH) {
  if (!porH || !(porH > 0)) return '—';
  const h = 1 / porH;
  if (h < 1) return `${(porH).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} por hora`;
  if (h < 48) return `1 a cada ${(h).toLocaleString('pt-BR', { maximumFractionDigits: h < 10 ? 1 : 0 })} h`;
  return `1 a cada ${inteiro(h / 24)} dias`;
}
const porDia = (porH) => (porH > 0 ? `${(porH * 24).toLocaleString('pt-BR', { maximumFractionDigits: porH * 24 < 10 ? 1 : 0 })} por dia` : '');
const CABECALHO_CACA = '<tr><th scope="col">#</th><th scope="col">Hunt</th><th scope="col" class="n">Nível</th><th scope="col" class="n">Abates/h</th><th scope="col" class="n">XP/h</th><th scope="col" class="n">Ouro/h</th><th scope="col" class="n">Shiny</th><th scope="col" class="n">Luta</th><th scope="col">Golpe principal</th><th scope="col">Risco</th><th scope="col"><span class="sr">Ir para a hunt</span></th></tr>';
const CABECALHO_OUTLAND = '<tr><th scope="col">#</th><th scope="col">Hunt</th><th scope="col" class="n">Nível</th><th scope="col" title="A Outland da conta, como o jogo escreve na hunt; fora da Outland, —">Outland</th><th scope="col" class="n">Abates/h</th><th scope="col" class="n">Bronze Boss Token</th><th scope="col" class="n">Fragmento ou osso</th><th scope="col" class="n">Qualquer raro</th><th scope="col" class="n">Luta</th><th scope="col">Golpe principal</th><th scope="col">Risco</th><th scope="col"><span class="sr">Ir para a hunt</span></th></tr>';

let outlandDaConta = null; // { rotulo, mult } da última consulta
const celulaOutland = (l) => (l.outland
  ? `<td class="cel-outland" title="Hunt da Outland: os drops raros saem multiplicados por ×${Number(outlandDaConta?.mult ?? 1).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}">${esc(outlandDaConta?.rotulo ?? 'Outland')}${outlandDaConta ? `<small>×${Number(outlandDaConta.mult).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}</small>` : ''}</td>`
  : '<td class="espera">—</td>');
function limparNotasCaca() { $('caca-nota').textContent = ''; $('caca-destaques').textContent = ''; }
// Prey de hoje: o que cada cartela dá (o jogo diz quais valem; o hub só mostra e põe nas contas).
const TEXTO_PREY = {
  captura: (v) => `+${inteiro(v)}% de captura`,
  dano: (v) => `+${inteiro(v)}% de dano nele`,
  defesa: (v) => `−${inteiro(v)}% de dano dele`,
  spawn: (v) => `+${inteiro(v)} por onda`,
};
const chipsDoPrey = (lista) => (lista ?? []).map((e) => `<span class="chip-prey" data-bonus="${esc(e.bonus)}">${icPk([ltDoNome(e.nome), e.pokeId ? 60000 + e.pokeId : null], 20)}<b>${esc(e.nome ?? `#${e.pokeId}`)}</b> ${esc(TEXTO_PREY[e.bonus]?.(e.valor) ?? '')}</span>`).join('');
function marcaDoPrey(l) {
  const ps = l.prey ?? [];
  if (!ps.length) return '';
  const titulo = ps.map((e) => `${e.nome ?? `#${e.pokeId}`} ${TEXTO_PREY[e.bonus]?.(e.valor) ?? ''}`).join(' · ');
  const spawn = ps.filter((e) => e.bonus === 'spawn').reduce((n, e) => n + e.valor, 0);
  return ` <span class="tag-prey" title="Prey: ${esc(titulo)}">${spawn ? `Prey +${inteiro(Math.min(5, spawn))}/onda` : 'Prey'}</span>`;
}
// Multiplicador de tipo como o Hunt Analyser do jogo mostra (×0,25 quando os dois tipos resistem).
function rotuloMultTipo(mult) {
  if (mult == null || !Number.isFinite(mult)) return '';
  if (mult === 0) return '×0';
  if (mult <= 0.25) return '×0,25';
  if (mult <= 0.5) return '×0,5';
  if (mult >= 4) return '×4';
  if (mult >= 2) return '×2';
  return '×1';
}
function linhaDaCaca(l, posicao, { atual, primeira }) {
  const classe = [atual ? 'atual' : '', primeira ? 'primeira' : ''].join(' ');
  const forte = (c) => (c === cacaOrdem ? ' forte' : '');
  const mult = rotuloMultTipo(l.multTipo);
  const efeito = l.multTipo === 0 ? ', não afeta' : l.multTipo != null && l.multTipo <= 0.25 ? ', os dois tipos resistem' : l.efetividade > 1.01 ? ', super efetivo' : l.efetividade < 0.99 ? ', pouco efetivo' : '';
  const golpe = l.golpe ? `${esc(l.golpe.nome)} <small class="espera">${esc(TIPO_PT[l.golpe.tipo] ?? l.golpe.tipo)}${mult && mult !== '×1' ? ` ${mult}` : ''}${efeito}</small>` : '—';
  return `<tr class="${classe}"><td>${posicao ?? '—'}</td>` +
    `<td class="hunt">${icPk([ltDoNome(l.especie), l.pokeId ? 60000 + l.pokeId : null], 26)}<b>${esc(l.nome)}</b><small>${esc(l.especie && l.especie !== l.nome ? l.especie : '')}${atual ? ' · caçando agora' : ''}</small>${marcaDoPrey(l)}</td>` +
    `<td class="n">${inteiro(l.nivel)}</td>${cacaOrdem === 'outland' ? celulaOutland(l) : ''}<td class="n">${inteiro(l.abatesH)}</td>` +
    (cacaOrdem === 'outland'
      ? (l.raros
        ? `<td class="n" data-v="${l.raros.bossH}">${aCada(l.raros.bossH)}<br><small>${porDia(l.raros.bossH)}</small></td>` +
          `<td class="n" data-v="${l.raros.fragmentoH}">${aCada(l.raros.fragmentoH)}</td>` +
          `<td class="n" data-v="${l.raros.raroH}">${aCada(l.raros.raroH)}</td>`
        : '<td class="n">—</td><td class="n">—</td><td class="n"><small>fora da Outland</small></td>')
      : `<td class="n${forte('xp')}">${inteiro(l.xpH)}</td><td class="n${forte('ouro')}">${inteiro(l.ouroH)}</td>` +
        `<td class="n${forte('shiny')}" data-v="${l.shinyH ?? 0}" title="${l.capturasH != null ? `${inteiro(l.capturasH)} capturas/h` : ''}">${umShinyACada(l.shinyH)}</td>`) +
    `<td class="n" data-v="${l.lutaS ?? 1e9}">${segundos(l.lutaS)}</td><td class="cel-golpe">${golpe}</td><td class="cel-risco">${risco(l)}</td>` +
    `<td>${atual ? '<span class="espera">aqui</span>' : l.liberada === false ? '' : `<button type="button" class="ir-hunt" data-slug="${esc(l.slug)}" data-nome="${esc(l.nome)}">Ir</button>`}</td></tr>`;
}

function desenharCaca(r) {
  outlandDaConta = r?.outlandConta ?? (r?.outland?.escolhido ? { rotulo: r.outland.escolhido.rotulo, mult: r.outland.escolhido.mult } : null);
  Object.assign($('caca-cabecalho').closest('table').dataset, cacaOrdem === 'outland' ? { ordem: 'outland', cede: '4 5 7 9 10' } : { ordem: 'xp', cede: '8 9' });
  $('caca-cabecalho').innerHTML = cacaOrdem === 'outland' ? CABECALHO_OUTLAND : CABECALHO_CACA;
  if (r.ok && cacaOrdem === 'outland') return desenharOutland(r);
  const campo = { ouro: 'ouroH', shiny: 'shinyH' }[cacaOrdem] ?? 'xpH';
  const nomeCampo = { ouro: 'ouro/h', shiny: 'shiny/h' }[cacaOrdem] ?? 'XP/h';
  const valor = (l) => (cacaOrdem === 'shiny' ? umShinyACada(l?.[campo]) : inteiro(l?.[campo]));
  if (!r.ok) {
    $('caca-resumo').innerHTML = '';
    estadoDaCaca(r.erro ?? 'Não deu para calcular agora.');
    limparNotasCaca();
    return;
  }
  const melhor = r.linhas[0];
  const atual = r.atual;
  const ganho = melhor && atual && atual[campo] > 0 ? melhor[campo] / atual[campo] - 1 : null;
  const aj = r.ajuste;
  const cartaoMedido = aj?.fator != null
    ? `<div><span class="rotulo">Abates/h medidos</span><b>${inteiro(aj.abatesHMedido)}</b><span class="rotulo">${aj.aplicado ? `ajuste ×${aj.fator.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}` : 'sem ajuste'}</span></div>`
    : `<div><span class="rotulo">Abates/h medidos</span><b>${aj?.coletando ? '…' : '—'}</b><span class="rotulo">${aj?.coletando ? `medindo: ${inteiro(aj.minutos)} de 10 min` : 'sem medição ainda'}</span></div>`;
  $('caca-resumo').innerHTML = [
    `<div><span class="rotulo">Caçando agora</span><span class="destaque">${atual ? esc(atual.nome) : 'hunt fora da lista'}</span>${atual?.posicao ? `<span class="rotulo">${atual.posicao}ª de ${r.liberadas} hunts</span>` : ''}</div>`,
    `<div><span class="rotulo">Na atual</span><b>${atual ? valor(atual) : '—'}</b><span class="rotulo">${cacaOrdem === 'shiny' ? 'shiny' : nomeCampo}</span></div>`,
    `<div><span class="rotulo">Na melhor (${melhor ? esc(melhor.nome) : '—'})</span><b>${melhor ? valor(melhor) : '—'}</b><span class="rotulo ${ganho > 0.005 ? 'ganho' : ''}">${ganho == null ? nomeCampo : ganho > 0.005 ? `${pct(ganho)} que a de agora` : 'você já está na melhor'}</span></div>`,
    cartaoMedido,
  ].join('');

  const linhas = r.linhas.map((l, i) => linhaDaCaca(l, i + 1, { atual: atual && l.slug === atual.slug, primeira: i === 0 }));
  if (atual && !r.linhas.some((l) => l.slug === atual.slug)) {
    linhas.push(`<tr><td colspan="${cacaOrdem === 'outland' ? 12 : 11}" class="espera caca-separador">Sua hunt agora:</td></tr>`);
    linhas.push(linhaDaCaca(atual, atual.posicao || null, { atual: true, primeira: false }));
  }
  $('caca-linhas').innerHTML = linhas.join('') || `<tr><td colspan="${cacaOrdem === 'outland' ? 12 : 11}"><div class="caca-estado">Nenhuma hunt liberada para este pokémon.</div></td></tr>`;
  ligarTabela($('caca-linhas').closest('table'), 'caca', {
    rotulo: 'Filtrar hunts',
    chips: [{ id: 'seguro', rotulo: 'Só seguras', teste: (tr) => !!tr.querySelector('.risco-ok') }, { id: 'liberada', rotulo: 'Só onde dá para ir', teste: (tr) => !!tr.querySelector('.ir-hunt') || tr.classList.contains('atual') }],
  });

  const proxima = r.bloqueadas?.find((b) => melhor && b[campo] > melhor[campo]);
  // À vista: o que muda a escolha agora (próxima hunt, tipo do dia, Prey, ajuste). O resto vai no "Como funciona".
  const prey = r.prey ?? [];
  $('caca-destaques').innerHTML = [
    proxima ? `<span>No nível ${inteiro(proxima.nivel)}: ${esc(proxima.nome)} (${valor(proxima)}${cacaOrdem === 'shiny' ? '' : ` ${nomeCampo}`}).</span>` : '',
    r.sazonal ? `<span>Tipo do dia: ${esc(TIPO_PT[r.sazonal.tipo] ?? r.sazonal.tipo)} (bate ×2, aguenta ×4).</span>` : '',
    prey.length ? `<span class="linha-prey"><span>Prey de hoje:</span>${chipsDoPrey(prey)}</span>` : '',
  ].filter(Boolean).join(' ');
  $('caca-nota').innerHTML = [
    `${esc(r.pokemon.nome)} nível ${inteiro(r.pokemon.level)}: ${r.liberadas} hunts liberadas.`,
    'XP e ouro sem bônus.',
    prey.length ? 'Prey: dano, defesa e captura valem só contra a espécie da cartela.' : '',
    aj?.aplicado ? `Ajustado pelo ritmo medido na hunt de agora${aj.mesmoPokemon ? '' : ' (com o pokémon que está caçando)'}.` : '',
    r.captura ? `Shiny/h: uma ${esc(r.captura.bola.nome)} por selvagem derrotado, com os bônus de agora.` : '',
    r.tempoPorMapa ? 'Tempo por abate: pokeidleguide.io.' : 'Tempo por abate: 3,4 s em todas.',
    ...(r.avisos ?? []),
  ].filter(Boolean).map((t) => `<span>${t}</span>`).join(' ');
}

// Onde caçar na Outland: só as hunts de lá, pelos drops raros por hora da conta.
function desenharOutland(r) {
  const o = r.outland ?? {};
  const multTxt = (m) => `×${Number(m).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`;
  if (!o.escolhido && !o.semHunts) {
    $('caca-resumo').innerHTML = '';
    estadoDaCaca('A Outland não carregou. Abra o Onde caçar de novo.');
    limparNotasCaca();
    return;
  }
  if (o.semHunts || !r.linhas.length) {
    $('caca-resumo').innerHTML = '';
    estadoDaCaca(o.semHunts ? 'Nenhuma hunt da Outland nesta conexão.' : `${r.pokemon.nome} não vence nenhuma hunt da Outland liberada.`);
    limparNotasCaca();
    return;
  }
  const melhor = r.linhas[0];
  const atual = r.atual;
  const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  $('caca-resumo').innerHTML = [
    `<div><span class="rotulo">Sua Outland</span><b>${esc(o.escolhido.rotulo)} ${multTxt(o.escolhido.mult)}</b><span class="rotulo ${o.podeSubir ? 'ganho' : ''}">${o.podeSubir ? `já libera a ${esc(o.maximo.rotulo)} ${multTxt(o.maximo.mult)}: troque no Mapa` : o.proximo ? `a ${esc(o.proximo.rotulo)} (${multTxt(o.proximo.mult)}) abre no nível ${inteiro(o.proximo.nivel)}` : 'a mais alta'}</span></div>`,
    `<div><span class="rotulo">Loot Boost</span><b>${o.loot ? multTxt(o.loot.mult) : 'desligado'}</b><span class="rotulo">${o.loot ? `até ${hora(o.loot.ate)}` : `com ele: ${multTxt(o.mult * 2)}`}</span></div>`,
    `<div><span class="rotulo">Na melhor (${esc(melhor.nome)})</span><b>${aCada(melhor.raros?.bossH)}</b><span class="rotulo">Boss Token</span></div>`,
    `<div><span class="rotulo">Caçando agora</span><span class="destaque">${atual ? esc(atual.nome) : '—'}</span><span class="rotulo">${atual?.raros ? `Boss Token ${aCada(atual.raros.bossH)}` : atual ? 'fora da Outland' : ''}</span></div>`,
  ].join('');
  const linhas = r.linhas.map((l, i) => linhaDaCaca(l, i + 1, { atual: atual && l.slug === atual.slug, primeira: i === 0 }));
  // A hunt de agora, fora da Outland, entra no fim para comparar (marcada "caçando agora").
  if (atual && !r.linhas.some((l) => l.slug === atual.slug)) linhas.push(linhaDaCaca(atual, null, { atual: true, primeira: false }));
  $('caca-linhas').innerHTML = linhas.join('');
  ligarTabela($('caca-linhas').closest('table'), 'caca-outland', {
    rotulo: 'Filtrar hunts',
    chips: [{ id: 'seguro', rotulo: 'Só seguras', teste: (tr) => !!tr.querySelector('.risco-ok') }],
  });
  const pctB = (v) => `1 em ${inteiro(Math.round(1 / v))}`;
  $('caca-destaques').textContent = '';
  $('caca-nota').innerHTML = [
    `${esc(r.pokemon.nome)} nível ${inteiro(r.pokemon.level)}: ${r.linhas.length} hunts da Outland. Quem mata mais rápido acha mais drops.`,
    `Chance por abate: Bronze Boss Token ${pctB(o.chances.bossToken)}; cada fragmento ou osso, ${pctB(o.chances.fragChave)}.`,
    r.ajuste?.aplicado ? 'Abates/h ajustados pelo ritmo medido na hunt de agora.' : '',
    ...(r.avisos ?? []),
  ].filter(Boolean).join(' ');
}

async function consultarCaca() {
  const pedido = ++cacaPedido;
  estadoDaCaca('Simulando o seu pokémon em cada hunt…', 0);
  const i = Number($('caca-pokemon').value);
  const pk = Number.isInteger(i) ? cacaPokemons[i] : null;
  const r = await window.hub.consultarCaca(contaAtual, { pokemonId: pk?.id ?? null, ordem: cacaOrdem });
  if (pedido !== cacaPedido) return;
  desenharCaca(r);
}

window.hub.aoProgressoDaCaca((p) => {
  const barra = document.querySelector('.caca-barra span');
  if (barra) barra.style.width = `${Math.round(p * 100)}%`;
});

function marcarOrdem(ordem) {
  cacaOrdem = ordem;
  document.querySelectorAll('.caca-ordem button[data-ordem]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.ordem === ordem)));
}

$('abrir-caca').addEventListener('click', () => abrirCaca());
async function abrirCaca(ordem = null) {
  if (!contaAtual) return;
  if (ordem) marcarOrdem(ordem);
  window.hub.sobreposicao(true);
  caca.showModal();
  $('caca-resumo').innerHTML = '';
  limparNotasCaca();
  estadoDaCaca('Baixando os dados do jogo (só na primeira vez)…');
  const r = await window.hub.opcoesDeCaca(contaAtual);
  if (!r.ok) { estadoDaCaca(`Não deu para carregar os dados do jogo: ${r.erro}`); return; }
  cacaPokemons = r.pokemons;
  $('caca-pokemon').innerHTML = cacaPokemons.map((p, i) =>
    `<option value="${i}">${esc(p.nome)}${p.nome !== p.especie ? ` (${esc(p.especie)})` : ''} nv ${inteiro(p.nivel)}${p.shiny ? ' ✦' : ''}${p.ativo ? ' · na hunt' : ''}</option>`).join('');
  consultarCaca();
}
$('caca-pokemon').addEventListener('change', consultarCaca);
document.querySelectorAll('.caca-ordem button[data-ordem]').forEach((b) => b.addEventListener('click', () => {
  marcarOrdem(b.dataset.ordem);
  consultarCaca();
}));
$('caca-fechar').addEventListener('click', () => caca.close());
caca.addEventListener('close', () => window.hub.sobreposicao(false));


// ---------- filtros e ordenação das tabelas ----------
// Toda tabela das janelas (conta, onde caçar, mercado, registro): clique no título da coluna para ordenar
// (de novo inverte, a terceira volta à ordem original) e, nas listas maiores, um campo para filtrar.
// O estado fica guardado por tabela e volta a cada atualização da janela.
const estadoTabelas = new Map();
const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function valorDaCelula(td, numerica) {
  if (!td) return numerica ? -Infinity : '';
  if (td.dataset.v != null && td.dataset.v !== '') return Number(td.dataset.v);
  const t = td.textContent.trim();
  if (!numerica) return semAcento(t);
  const m = t.replace(/\s/g, '').match(/-?\d[\d.]*(,\d+)?/);
  return m ? Number(m[0].replace(/\./g, '').replace(',', '.')) : -Infinity;
}
function ligarTabela(tabela, chave, { chips = [], minFiltro = 10, rotulo = 'Filtrar' } = {}) {
  const corpo = tabela?.tBodies?.[0];
  if (!corpo) return;
  const st = estadoTabelas.get(chave) ?? { col: null, dir: 1, filtro: '', chips: {} };
  estadoTabelas.set(chave, st);
  const ehDado = (tr) => !(tr.cells.length === 1 && tr.cells[0].colSpan > 1);
  const linhas = [...corpo.rows];
  const dados = linhas.filter(ehDado);
  // A ordem original de cada linha (só nas linhas novas: as que já estavam na tela mantêm a delas).
  dados.forEach((tr, i) => { if (tr.dataset.ordem == null) tr.dataset.ordem = String(i); });
  const ths = [...(tabela.tHead?.rows[0]?.cells ?? [])];
  const aplicar = () => {
    const termos = semAcento(st.filtro).split(/\s+/).filter(Boolean);
    const ativos = chips.filter((c) => st.chips[c.id]);
    let vistos = 0;
    for (const tr of dados) {
      const texto = semAcento(tr.textContent);
      const ok = termos.every((t) => texto.includes(t)) && ativos.every((c) => c.teste(tr));
      porOculto(tr, !ok);
      if (ok) vistos++;
    }
    const ordenadas = [...dados];
    if (st.col != null) {
      const numerica = ths[st.col]?.classList.contains('n');
      ordenadas.sort((a, b) => {
        const va = valorDaCelula(a.cells[st.col], numerica);
        const vb = valorDaCelula(b.cells[st.col], numerica);
        const r = numerica ? va - vb : String(va).localeCompare(String(vb), 'pt-BR');
        return (r || Number(a.dataset.ordem) - Number(b.dataset.ordem)) * (r ? st.dir : 1);
      });
    } else ordenadas.sort((a, b) => Number(a.dataset.ordem) - Number(b.dataset.ordem));
    // Só mexe na tabela quando a ordem muda (a janela da conta passa por aqui a cada 5 s).
    const ordem = [...ordenadas, ...linhas.filter((x) => !ehDado(x))];
    if (ordem.some((tr, i) => corpo.rows[i] !== tr)) for (const tr of ordem) corpo.appendChild(tr);
    ths.forEach((th, i) => {
      th.classList.toggle('ord-cima', st.col === i && st.dir > 0);
      th.classList.toggle('ord-baixo', st.col === i && st.dir < 0);
      if (th.classList.contains('ordenavel')) porAtributo(th, 'aria-sort', st.col === i ? (st.dir > 0 ? 'ascending' : 'descending') : 'none');
    });
    const conta = barra?.querySelector('.tabela-conta');
    if (conta) conta.textContent = vistos === dados.length ? '' : `${vistos} de ${dados.length}`;
  };
  ths.forEach((th, i) => {
    if (!th.textContent.trim()) return;
    th.classList.add('ordenavel');
    th.tabIndex = 0;
    porAtributo(th, 'title', 'Ordenar por esta coluna');
    th.onclick = () => {
      const numerica = th.classList.contains('n');
      const primeiro = numerica ? -1 : 1;
      if (st.col !== i) { st.col = i; st.dir = primeiro; } else if (st.dir === primeiro) st.dir = -primeiro; else st.col = null;
      aplicar();
    };
    th.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); th.onclick(); } };
  });
  let barra = tabela.previousElementSibling?.classList?.contains('tabela-ferramentas') ? tabela.previousElementSibling : null;
  // A ordem é no título da coluna. A barra só existe quando há o que filtrar.
  const comFiltro = dados.length >= minFiltro || !!st.filtro;
  const assinatura = `${ths.length}#${comFiltro}#${chips.map((c) => c.id).join(',')}`;
  if (barra && barra.dataset.assinatura !== assinatura) { barra.remove(); barra = null; }
  if (!barra && (comFiltro || chips.length)) {
    barra = document.createElement('div');
    barra.className = 'tabela-ferramentas';
    barra.dataset.assinatura = assinatura;
    barra.innerHTML = `${comFiltro ? `<input type="search" class="filtro-tabela" placeholder="${esc(rotulo)}…" aria-label="${esc(rotulo)} a tabela">` : ''}${chips.map((c) => `<button type="button" class="chip-filtro" data-chip="${esc(c.id)}" aria-pressed="false">${esc(c.rotulo)}</button>`).join('')}<span class="tabela-conta" aria-live="polite"></span>`;
    tabela.before(barra);
  }
  if (barra) {
    const campo = barra.querySelector('.filtro-tabela');
    if (campo) {
      if (document.activeElement !== campo) campo.value = st.filtro;
      campo.oninput = () => { st.filtro = campo.value; aplicar(); };
    }
    barra.querySelectorAll('.chip-filtro').forEach((b) => {
      b.setAttribute('aria-pressed', String(!!st.chips[b.dataset.chip]));
      b.onclick = () => { st.chips[b.dataset.chip] = !st.chips[b.dataset.chip]; b.setAttribute('aria-pressed', String(!!st.chips[b.dataset.chip])); aplicar(); };
    });
  }
  aplicar();
}
// Filtro para uma lista simples (o registro do hub).
function ligarLista(lista, chave) {
  if (!lista) return;
  const st = estadoTabelas.get(chave) ?? { filtro: '' };
  estadoTabelas.set(chave, st);
  let barra = lista.previousElementSibling?.classList?.contains('tabela-ferramentas') ? lista.previousElementSibling : null;
  if (!barra) {
    barra = document.createElement('div');
    barra.className = 'tabela-ferramentas';
    barra.innerHTML = '<input type="search" class="filtro-tabela" placeholder="Filtrar o registro…" aria-label="Filtrar o registro"><span class="tabela-conta" aria-live="polite"></span>';
    lista.before(barra);
  }
  const campo = barra.querySelector('.filtro-tabela');
  const aplicar = () => {
    const termos = semAcento(st.filtro).split(/\s+/).filter(Boolean);
    let vistos = 0;
    const itens = [...lista.children];
    for (const li of itens) { const ok = termos.every((t) => semAcento(li.textContent).includes(t)); li.hidden = !ok; if (ok) vistos++; }
    barra.querySelector('.tabela-conta').textContent = termos.length ? `${vistos} de ${itens.length}` : '';
  };
  if (document.activeElement !== campo) campo.value = st.filtro;
  campo.oninput = () => { st.filtro = campo.value; aplicar(); };
  aplicar();
}
const digitandoFiltro = (raiz) => !!document.activeElement?.matches?.('.filtro-tabela') && raiz.contains(document.activeElement);

// Faixas da nota (Calculadora do jogo): uma a cada ponto, a nota no limite fica na de baixo.
const FAIXAS_NOTA = ['Extremamente fraco', 'Fraco', 'Mediano', 'Razoável', 'Bom', 'Forte', 'Poderoso', 'Mítico', 'Legendário', 'Divino'];
function notaTxt(p) {
  if (p.nota === 'glitch') return '<span class="nota nota-glitch" title="Lendário ou Mítico: o ×4 passa do topo da régua de 0 a 10 (no jogo aparece INESTIMÁVEL)">GLITCH</span>';
  const n = Number(p.nota);
  if (p.nota == null || !Number.isFinite(n)) return '—';
  const f = Math.min(10, Math.max(1, Math.ceil(n - 1e-9) || 1));
  return `<span class="nota nota-f${f}" title="${FAIXAS_NOTA[f - 1]}${p.notaDoJogo ? '' : ' · calculada pelo hub com a fórmula do jogo'}${n >= 3.5 ? ' · entra no Mercado (3,5+)' : ''}">${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`;
}

// ---------- ideias do Radar: valor das capturas, bolsa e loot, PvP ----------
const VEREDITO_CLASSE = { excepcional: 'vd-excepcional', otimo: 'vd-otimo', bom: 'vd-bom', justo: 'vd-justo', caro: 'vd-caro' };
const seloVeredito = (v) => (v ? `<span class="vd ${VEREDITO_CLASSE[v.id] ?? ''}" title="${v.poucas ? 'Poucas vendas de referência: no máximo BOM.' : ''}">${esc(v.nome)}</span>` : '—');
const comSinal = (v) => (v > 0 ? `+${inteiro(v)}` : inteiro(v));
// Número grande encurtado para caber na tabela (17,5 bi; 250 mi; 950 mil); o valor inteiro vai no title.
const curto = (v) => {
  if (v == null || !Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  const f = (x, suf) => `${(Math.round(x * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: x >= 100 ? 0 : 1 })} ${suf}`;
  const t = a >= 999.95e6 ? f(a / 1e9, 'bi') : a >= 999.5e3 ? f(a / 1e6, 'mi') : a >= 1e5 ? f(a / 1e3, 'mil') : Math.round(a).toLocaleString('pt-BR');
  return `${v < 0 ? '-' : ''}${t}`;
};
const curtoSinal = (v) => (v > 0 ? `+${curto(v)}` : curto(v));

// As três colunas de valor de uma captura (Vale, Raridade, Evoluir ou Mega).
function celulasDeValor(p, d) {
  const v = p.valor;
  if (!v) return '<td class="n" data-v="-1"><span class="contagem-mini" title="Só pokémon com nota 3,5+ e nível 50+ (a regra do Mercado do jogo).">—</span></td><td class="n" data-v="999">—</td><td data-v="-1e15">—</td>';
  if (v.pendente) {
    const t = d.mercadoLigado ? ['lendo…', 'O hub está lendo a Tabela de Preços do jogo para esta espécie (uma consulta a cada 5 a 10 s).'] : ['monitor desligado', 'Ligue o monitor do mercado (Menu › Mercado) para o hub ler a Tabela de Preços.'];
    return `<td class="n quebra" data-v="-1"><span class="contagem-mini" title="${t[1]}">${t[0]}</span></td><td class="n" data-v="999">—</td><td data-v="-1e15">—</td>`;
  }
  const g = v.gold;
  const o = v.orb;
  const base = g ?? o;
  const moeda = g ? '' : ' gemas';
  const vale = base
    ? `<span title="Valor de mercado ${inteiro(base.valor)}${moeda} (faixa típica ${inteiro(base.faixa[0])} a ${inteiro(base.faixa[1])}). Já sem a taxa do jogo: ${inteiro(base.liquido)}. ${base.parecidas} vendas parecidas nos últimos 30 dias.">${inteiro(base.liquido)}${moeda}</span>${base.poucas ? '<small title="Menos de 5 vendas parecidas: o valor é só uma referência.">poucas vendas</small>' : ''}${g && o ? `<small>${inteiro(o.liquido)} gemas</small>` : ''}`
    : `<span class="contagem-mini">sem vendas em 30 dias</span>`;
  const rar = v.raridade ? `top ${v.raridade.topPct}%` : '—';
  const ev = (v.evolucoes ?? []).find((x) => x.lucro != null) ?? (v.evolucoes ?? [])[0];
  let evo = '—';
  if (ev) {
    const oque = ev.tipo === 'mega' ? `Mega: ${esc(ev.nome)}` : `→ ${esc(ev.nome)}`;
    const nivel = ev.nivelOk ? '' : `<small>precisa do nível ${inteiro(ev.nivel)}</small>`;
    evo = ev.lucro != null
      ? `<span title="Valor líquido depois de ${ev.tipo === 'mega' ? 'fazer Mega' : 'evoluir'} menos o líquido de vender como está${ev.pedra ? ` e menos a ${esc(ev.pedra)} (${inteiro(ev.custoPedra)} de ouro)` : ''}.">${oque}<small class="${ev.lucro > 0 ? 'risco-ok' : ''}">${comSinal(ev.lucro)}</small></span>${nivel}`
      : `<span title="${esc(ev.semPreco ?? '')}">${oque}<small>${esc(ev.semPreco ?? 'sem preço')}</small></span>`;
  }
  return `<td class="n quebra" data-v="${base?.liquido ?? -1}">${vale}</td><td class="n" data-v="${v.raridade?.topPct ?? 999}">${rar}</td><td class="quebra" data-v="${ev?.lucro ?? -1e15}">${evo}</td>`;
}

function abaBolsa(d) {
  const b = d.bolsa ?? { itens: [], total: 0, totalGemas: 0 };
  const l = d.loot ?? { itens: [], totalH: null };
  const lido = d.mercadoLidoEm ? `preços de ${new Date(d.mercadoLidoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : 'sem leitura do mercado ainda';
  const p3 = (x) => (x ? `<span title="Vender rápido (abaixo do menor anúncio) · preço de mercado (média de 7 dias) · esperar (15% acima)">${inteiro(x.rapido)}<small>${inteiro(x.mercado)} · ${inteiro(x.esperar)}</small></span>` : '—');
  const linhasBolsa = b.itens.map((x) => `<tr><td class="hunt">${icItem(x.itemId, 22)}<b>${esc(x.nome)}</b></td><td class="n">${inteiro(x.qtd)}</td><td class="n">${x.npc != null ? inteiro(x.npc) : '—'}</td><td class="n">${x.mercadoOuro != null ? inteiro(x.mercadoOuro) : '—'}</td><td class="quebra">${x.melhor === 'mercado' ? `<span class="risco-ok">mercado</span>${x.ganhoMercado != null ? `<small>+${inteiro(x.ganhoMercado)} cada</small>` : ''}` : x.melhor === 'npc' ? 'NPC' : '—'}</td><td class="n">${x.total != null ? inteiro(x.total) : '—'}</td><td class="n quebra">${p3(x.precos?.ouro)}</td><td class="n">${x.mercadoGemas != null ? inteiro(x.mercadoGemas) : '—'}</td></tr>`);
  const linhasLoot = l.itens.map((x) => `<tr><td class="hunt">${icItem(x.itemId, 22)}<b>${esc(x.nome)}</b></td><td class="n">${inteiro(x.qtd)}</td><td class="n">${x.porHora != null ? dec(x.porHora, 1) : '—'}</td><td>${x.melhor === 'mercado' ? 'mercado' : x.melhor === 'npc' ? 'NPC' : '—'}</td><td class="n">${x.totalH != null ? inteiro(x.totalH) : '—'}</td></tr>`);
  const lucroH = d.custos?.lucroH != null && l.totalH != null ? d.custos.lucroH + l.totalH : null;
  return `<div class="caca-resumo">
    <div><span class="rotulo">Valor da bolsa</span><b>${inteiro(b.total)}</b><span class="rotulo">ouro, sem poções</span></div>
    <div><span class="rotulo">Ou em gemas</span><b>${inteiro(b.totalGemas)}</b><span class="rotulo">sem a taxa</span></div>
    <div><span class="rotulo">Loot nesta abertura</span><b>${l.totalH != null ? inteiro(l.totalH) : '—'}</b><span class="rotulo">de ouro por hora</span></div>
    <div><span class="rotulo">Lucro com loot</span><b>${lucroH != null ? inteiro(lucroH) : '—'}</b><span class="rotulo">de ouro por hora</span></div>
  </div>
  <h3 class="conta-sub">Sua bolsa: NPC ou mercado?</h3>
  <div class="tab-bolsa">${tabela(['Item', { t: 'Qtd', n: true }, { t: 'NPC paga', n: true }, { t: 'Mercado (líquido)', n: true }, 'Melhor', { t: 'Total', n: true }, { t: 'Anunciar por', n: true }, { t: 'Em gemas (líquido)', n: true }], linhasBolsa, d.mercadoLidoEm ? 'Nada na bolsa com preço conhecido.' : 'Ligue o monitor em Mercado para ver os preços.')}</div>
  <h3 class="conta-sub">Loot desta abertura</h3>
  ${tabela(['Item', { t: 'Caiu', n: true }, { t: 'Por hora', n: true }, 'Melhor', { t: 'Valor por hora', n: true }], linhasLoot, 'Nenhum loot com preço ainda.')}
  <p class="caca-nota">Mercado: média de 7 dias, já sem a taxa. ${esc(lido)}.</p><p class="caca-nota">Em Anunciar por, o preço de cima vende rápido. Com menos de 5 vendas na semana, o item fica sem preço.</p>`;
}

function blocoPvp(d) {
  const t = d.pvp ?? [];
  if (!t.length) return '';
  const menor = t.reduce((a, b) => (b.nivel < a.nivel ? b : a), t[0]);
  const linhas = t.map((p) => `<tr${p === menor && t.length > 1 ? ' class="atual"' : ''}><td><b>${esc(p.nome)}</b>${p.shiny ? ` <span class="marca-shiny" title="Shiny">${icShiny()}</span>` : ''}</td><td class="n">${inteiro(p.nivel)}</td><td class="n">${inteiro(p.ranqueado)} <small>(${dec(p.forcaRanqueado, 2)}×)</small></td><td class="n">${inteiro(p.guerra)} <small>(${dec(p.forcaGuerra, 2)}×)</small></td><td class="n">${inteiro(p.showdown)}</td><td class="n">+${inteiro(p.mais100.ranqueado)} / +${inteiro(p.mais100.guerra)}</td></tr>`);
  return `<h3 class="conta-sub">Nível no PvP</h3>
  ${tabela(['Pokémon', { t: 'Nível', n: true }, { t: 'Ranqueado e ginásio', n: true }, { t: 'Guerra de guildas', n: true }, { t: 'Showdown', n: true }, { t: '+100 níveis rendem', n: true }], linhas, '')}
  <p class="caca-nota">No PvP, o nível acima de 150 vale menos: suba o de menor nível.</p><p class="caca-nota">Entre parênteses: a força contra um nível 150.</p>`;
}

// ---------- detalhes da conta: XP, capturas, estoque, horas online ----------
const contaDialogo = $('conta-dialogo');
let contaAba = 'xp';
let contaTimer = null;
const mult = (v) => `×${Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const QUEM = { ambos: 'treinador e pokémon', treinador: 'treinador', pokemon: 'pokémon' };
const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const restaAte = (t) => (t ? minutosAte(t, Date.now()) ?? 'acabando' : 'sem prazo');
// Coluna com `cede`: some na janela estreita, para as outras caberem.
const tabela = (cab, linhas, vazio) => (linhas.length
  ? `<table class="caca-tabela" data-cede="${cab.map((c, i) => (c.cede ? i + 1 : '')).filter(Boolean).join(' ')}"><thead><tr>${cab.map((c) => `<th scope="col"${c.n ? ' class="n"' : ''}>${c.t ?? c}</th>`).join('')}</tr></thead><tbody>${linhas.join('')}</tbody></table>`
  : `<div class="caca-estado">${vazio}</div>`);

function abaXp(d) {
  const x = d.xp;
  const m = x.medido;
  const itens = x.bonus.itens.map((i) => `<tr><td>${esc(i.nome)}${i.detalhe ? ` <small class="espera">${esc(i.detalhe)}</small>` : ''}</td><td class="n">${mult(i.mult)}</td><td>${QUEM[i.quem]}</td><td>${esc(restaAte(i.ate))}</td></tr>`);
  const pausada = d.visorAberto ? '<p class="conta-aviso">Com o jogo aberto, o hub não vê os abates.</p>' : '';
  return `${pausada}
  <div class="caca-resumo">
    <div><span class="rotulo">XP/h do treinador</span><b>${inteiro(m.xpTreinadorH)}</b><span class="rotulo">${inteiro(m.xpTreinador)} nesta abertura</span></div>
    <div><span class="rotulo">XP/h do pokémon</span><b>${inteiro(m.xpPokemonH)}</b><span class="rotulo">${inteiro(m.xpPokemon)} nesta abertura</span></div>
    <div><span class="rotulo">XP por abate</span><b>${inteiro(m.porAbateTreinador)}</b><span class="rotulo">${x.xpBase ? `base da hunt: ${inteiro(x.xpBase)}` : 'base da hunt: —'}</span></div>
    <div><span class="rotulo">Bônus total</span><b>${mult(x.bonus.treinador)}</b><span class="rotulo">${x.multMedido ? `medido: ${mult(x.multMedido.treinador)}` : 'treinador'}${Math.abs(x.bonus.pokemon - x.bonus.treinador) > 0.001 ? ` · pokémon ${mult(x.bonus.pokemon)}` : ''}</span></div>
  </div>
  <h3 class="conta-sub">Bônus de XP ativos agora</h3>
  ${tabela(['Bônus', { t: 'Multiplica', n: true }, 'Vale para', 'Termina em'], itens, 'Nenhum bônus de XP ativo agora.')}
  <p class="caca-nota">Os bônus se multiplicam.${x.multMedido && Math.abs(x.multMedido.treinador / x.bonus.treinador - 1) > 0.05 ? ' O medido difere: pode haver bônus fora da lista.' : ''}</p>`;
}

// Chance de captura e de Shiny agora: a hunt em que a conta está, a bola do arremesso automático e os boosts que estão valendo.
function blocoChances(d) {
  const ch = d.chances;
  if (!ch || ch.erro) return ch?.erro ? `<p class="caca-nota fica">Chance de captura: ${esc(ch.erro)}</p>` : '';
  const pct = (v, casas = 2) => (v == null ? '—' : `${(v * 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`);
  const umEm = (v) => (v > 0 ? `1 em ${inteiro(Math.round(1 / v))}` : '—');
  const mult = (m) => `×${m.toLocaleString('pt-BR', { maximumFractionDigits: 3 })}`;
  const ate = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const lista = (bs) => (bs.length ? bs.map((b) => `${esc(b.nome)} ${mult(b.mult)} <small>até ${ate(b.ate)}</small>`).join(' · ') : 'nenhum agora');
  const hu = ch.hunt;
  // Grade de divs (e não <table>): a aba já tem a tabela de capturas com filtro e ordenação.
  const linhas = (hu?.linhas ?? []).map((l) => `<div class="ch-linha"><span><b>${esc(l.nome)}</b></span><span class="n">${pct(l.peso, 0)}</span><span class="n">${l.preyCaptura > 1 ? `<small class="tag-prey" title="Prey: +${inteiro((l.preyCaptura - 1) * 100)}% de captura nesta espécie">Prey</small> ` : ''}${pct(l.captura)}${l.noTeto ? ' <small>no teto</small>' : ''}</span><span class="n">${pct(l.capturaSemBoost)}</span><span class="n">${l.temShiny ? umEm(l.shiny) : '<small>sem Shiny</small>'}</span><span class="n">${l.temShiny ? umEm(l.shinyCapturado) : '—'}</span></div>`);
  const m = ch.medido;
  return `<h3 class="conta-sub">Chance agora${hu ? ` na hunt ${esc(hu.nome)}` : ''}</h3>
  <div class="caca-resumo">
    <div><span class="rotulo">Captura por arremesso</span><b>${hu ? pct(hu.captura) : '—'}</b><span class="rotulo">${hu ? `sem boost: ${pct(hu.capturaSemBoost)}` : 'a conta não está numa hunt'}</span></div>
    <div><span class="rotulo">Shiny por arremesso</span><b>${hu ? umEm(hu.shiny) : '—'}</b><span class="rotulo">${hu ? `sem boost: ${umEm(hu.shinySemBoost)}` : `base: ${umEm(ch.chanceShinyBase)}`}</span></div>
    <div><span class="rotulo">Capturar um Shiny</span><b>${hu ? umEm(hu.shinyCapturado) : '—'}</b><span class="rotulo">arremessos</span></div>
    <div><span class="rotulo">Medido nesta abertura</span><b>${m ? pct(m.captura) : '—'}</b><span class="rotulo">${m ? `${inteiro(m.capturas)} capturas em ${inteiro(m.bolas)} arremessos` : 'ainda sem arremessos'}</span></div>
  </div>
  <p class="caca-nota fica"><b>Capture Boost</b> ${mult(ch.multCaptura)}: ${lista(ch.boosts?.captura ?? [])}. <b>Secret Lure (Shiny)</b> ${mult(ch.multShiny)}: ${lista(ch.boosts?.shiny ?? [])}.${ch.prey?.length ? ` <span class="linha-prey"><b>Prey de hoje:</b>${chipsDoPrey(ch.prey)}</span>` : ''}</p>
  ${linhas.length ? `<div class="chances-especies"><div class="ch-linha ch-cab"><span>Espécie</span><span class="n">Aparece</span><span class="n">Captura</span><span class="n">Sem boost</span><span class="n">Shiny</span><span class="n">Capturar Shiny</span></div>${linhas.join('')}</div>` : ''}
  <p class="caca-nota">"Medido": o que aconteceu desde que o hub abriu.</p><p class="caca-nota">Uma bola por selvagem derrotado. Se ela não fecha, o Shiny vai embora. O Prey de captura vale só na espécie da cartela, e não no Safari.</p>`;
}

function abaCapturas(d) {
  const c = d.contagem;
  const vNota = (p) => (p.nota === 'glitch' ? 11 : Number.isFinite(Number(p.nota)) && p.nota != null ? Number(p.nota) : -1);
  const linhas = d.capturas.map((p) => `<tr${p.shiny ? ' class="atual"' : ''} data-shiny="${p.shiny ? 1 : 0}" data-nota="${vNota(p)}"><td data-v="${p.em}">${hora(p.em)}</td><td class="hunt">${icPk([...(p.looktypes ?? []), ltDoNome(p.nome)], 26)}<b>${esc(p.nome ?? `#${p.speciesId}`)}</b>${seloVariante(p.speciesId)}${p.shiny ? ` <span class="marca-shiny">${icShiny()} shiny</span>` : ''}</td><td class="n">${inteiro(p.nivel)}</td><td class="n" data-v="${p.qualidade ?? -1}">${p.qualidade != null ? Number(p.qualidade).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : '—'}</td><td class="n" data-v="${p.potencia ?? -1}">${p.potencia ? `P${p.potencia}` : '—'}</td><td class="n" data-v="${p.ivMedio ?? -1}">${p.ivMedio != null ? p.ivMedio.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '—'}</td><td class="n" data-v="${vNota(p)}">${notaTxt(p)}</td>${celulasDeValor(p, d)}</tr>`);
  return `<div class="caca-resumo">
    <div><span class="rotulo">Capturas</span><b>${inteiro(c.capturas)}</b><span class="rotulo">${c.horas > 0.03 ? `${inteiro(c.capturas / c.horas)} por hora online` : ''}</span></div>
    <div><span class="rotulo">Shiny vistos</span><b>${inteiro(c.shiniesVistos)}</b><span class="rotulo"></span></div>
    <div><span class="rotulo">Shiny capturados</span><b>${inteiro(c.shinies)}</b><span class="rotulo"></span></div>
    <div><span class="rotulo">Tempo online</span><b>${horasMs(c.horas * 3_600_000)}</b><span class="rotulo"></span></div>
  </div>
  ${blocoChances(d)}
  <h3 class="conta-sub">Últimas capturas</h3>
  <div class="tab-capturas">${tabela(['Hora', 'Pokémon', { t: 'Nível', n: true }, { t: 'Qualidade', n: true }, { t: 'Potência', n: true }, { t: 'IV médio', n: true }, { t: 'Nota', n: true }, { t: 'Vale (sem taxa)', n: true }, { t: 'Raridade', n: true }, 'Evoluir ou Mega'], linhas, 'Nenhuma captura ainda.')}</div>
  <p class="caca-nota">As últimas 100 capturas. Com o jogo aberto no hub, elas aparecem só no jogo.</p>
  <p class="caca-nota">Vale: a mediana das vendas reais de 30 dias, já sem a taxa.</p><p class="caca-nota">Só nota 3,5+ e nível 50+. Raridade: % das vendas com nota igual ou maior. Evoluir ou Mega: ganho já sem a pedra.</p>`;
}

// Planejar a ausência: quanto de cada bola, poção e revive a conta gasta em X horas, no ritmo medido.
let horasAusencia = 8;
let ultimoEstoque = null;
function tabelaDaAusencia(d) {
  const e = d.estoque;
  const precos = new Map((d.custos?.linhas ?? []).map((l) => [`${l.kind}:${l.id}`, l.preco]));
  const linhas = [
    ...e.bolas.map((b) => ({ ...b, kind: 'ball' })),
    ...e.pocoes.map((p) => ({ ...p, kind: 'item' })),
    ...(e.revives ?? []).map((p) => ({ ...p, kind: 'item' })),
  ].filter((x) => x.gastoH > 0);
  if (!linhas.length) return '<p class="caca-nota fica">Cace por alguns minutos para ver o gasto por hora.</p>';
  let custo = 0;
  const html = linhas.map((x) => {
    const precisa = Math.ceil(x.gastoH * horasAusencia);
    const falta = Math.max(0, precisa - x.qtd);
    const preco = precos.get(`${x.kind}:${x.id}`);
    if (falta && preco) custo += falta * preco;
    return `<tr><td class="hunt">${x.kind === 'ball' ? icBola(x.id, 22) : icItem(x.id, 22)}<b>${esc(x.nome)}</b></td><td class="n">${inteiro(precisa)}</td><td class="n">${inteiro(x.qtd)}</td><td class="n">${falta ? `<b>${inteiro(falta)}</b>` : 'dá'}</td></tr>`;
  });
  return `${tabela(['Item', { t: `Gasto em ${inteiro(horasAusencia)} h`, n: true }, { t: 'Na bolsa', n: true }, { t: 'Falta comprar', n: true }], html, '')}
  ${custo ? `<p class="caca-nota fica">Repor: ~${inteiro(custo)} de ouro.</p>` : ''}`;
}
document.addEventListener('input', (ev) => {
  if (ev.target.id !== 'ausencia-horas' || !ultimoEstoque) return;
  const h = Math.floor(Number(ev.target.value));
  if (!(h >= 1 && h <= 72)) return;
  horasAusencia = h;
  trocarHTML($('ausencia-tabela'), tabelaDaAusencia(ultimoEstoque));
  aplicarMedidas($('ausencia-tabela'));
});

function abaEstoque(d) {
  ultimoEstoque = d;
  const ausencia = `<h3 class="conta-sub">Planejar a ausência</h3>
  <label class="ausencia">Vou deixar caçando por <input type="number" id="ausencia-horas" min="1" max="72" step="1" value="${horasAusencia}"> horas</label>
  <div id="ausencia-tabela">${tabelaDaAusencia(d)}</div>`;
  const e = d.estoque;
  const gasto = (g) => (g != null ? inteiro(g) : '—');
  const dura = (q, g) => (g > 0 ? duracao(q / g) : '—');
  const vDura = (q, g) => (g > 0 ? q / g : 1e12);
  const bolas = e.bolas.map((b) => `<tr${b.marcada ? ' class="atual"' : ''}><td class="hunt">${icBola(b.id, 22)}<b>${esc(b.nome)}</b>${b.marcada ? ' <small>no arremesso automático</small>' : ''}</td><td class="n">${inteiro(b.qtd)}</td><td class="n">${gasto(b.gastoH)}</td><td class="n" data-v="${vDura(b.qtd, b.gastoH)}">${dura(b.qtd, b.gastoH)}</td></tr>`);
  const itens = (lista) => lista.map((p) => `<tr${p.automatico ? ' class="atual"' : ''}><td class="hunt">${icItem(p.id, 22)}<b>${esc(p.nome)}</b>${p.cura ? ` <small>cura ${inteiro(p.cura)}</small>` : ''}${p.automatico ? ' <small>no automático</small>' : ''}</td><td class="n">${inteiro(p.qtd)}</td><td class="n">${gasto(p.gastoH)}</td><td class="n" data-v="${vDura(p.qtd, p.gastoH)}">${dura(p.qtd, p.gastoH)}</td></tr>`);
  const cab = ['Item', { t: 'Na bolsa', n: true }, { t: 'Gasto por hora', n: true }, { t: 'Dura', n: true }];
  const cu = d.custos;
  const linhasCusto = (cu?.linhas ?? []).map((l) => `<tr><td class="hunt">${l.kind === 'ball' ? icBola(l.id, 22) : icItem(l.id, 22)}<b>${esc(l.nome)}</b></td><td class="n">${inteiro(l.qtd)}</td><td class="n">${l.preco ? inteiro(l.preco) : '—'}</td><td class="n">${l.preco ? inteiro(l.custo) : 'sem preço'}</td></tr>`);
  const porH = (v) => (v != null ? `${inteiro(v)} por hora` : '');
  const custos = cu && cu.linhas.length ? `<h3 class="conta-sub">Custos desta abertura</h3>
  <div class="caca-resumo">
    <div><span class="rotulo">Ouro ganho</span><b>${inteiro(cu.ouro)}</b><span class="rotulo">${porH(cu.ouroH)}</span></div>
    <div><span class="rotulo">Custos</span><b>${inteiro(cu.custo)}</b><span class="rotulo">${porH(cu.custoH)}</span></div>
    <div><span class="rotulo">Lucro líquido</span><b>${inteiro(cu.lucro)}</b><span class="rotulo">${porH(cu.lucroH)}</span></div>
  </div>
  ${tabela(['Item', { t: 'Gastos', n: true }, { t: 'Preço', n: true }, { t: 'Custo', n: true }], linhasCusto, '')}
  <p class="caca-nota">Preços da loja de ouro.</p>` : '';
  const cr = d.cura;
  const pct = (v) => `${Math.round(v * 100)}%`;
  const linhasCura = (cr?.linhas ?? []).map((l) => `<tr${l.nome === cr.melhor?.nome ? ' class="atual"' : ''}><td class="hunt">${icItem(l.id, 22)}<b>${esc(l.nome)}</b></td><td class="n">${inteiro(l.preco)}</td><td class="n">${inteiro(l.cura)}</td><td class="n">${inteiro(l.efetiva)}</td><td class="n">${inteiro(l.usosH)}</td><td class="n">${inteiro(l.custoH)}</td><td class="n">${inteiro(l.custoHSugerido)}</td></tr>`);
  const cura = cr ? `<h3 class="conta-sub">Qual poção sai mais barata</h3>
  <div class="caca-resumo">
    <div><span class="rotulo">Vida curada por hora</span><b>${inteiro(cr.hpH)}</b><span class="rotulo">nesta sessão</span></div>
    <div><span class="rotulo">Gasto com poção</span><b>${inteiro(cr.atualH)}</b><span class="rotulo">de ouro por hora</span></div>
    <div><span class="rotulo">Com o limiar de ${pct(cr.limiar)}</span><b>${cr.melhor ? inteiro(cr.melhor.custoH) : '—'}</b><span class="rotulo">${cr.melhor ? esc(cr.melhor.nome) : ''}</span></div>
    <div><span class="rotulo">Com o limiar de ${pct(cr.limiarSugerido)}</span><b>${cr.melhorSugerido ? inteiro(cr.melhorSugerido.custoHSugerido) : '—'}</b><span class="rotulo">${cr.melhorSugerido ? esc(cr.melhorSugerido.nome) : ''}</span></div>
  </div>
  ${tabela(['Poção', { t: 'Preço', n: true }, { t: 'Cura', n: true }, { t: `Cura de fato (${pct(cr.limiar)})`, n: true }, { t: 'Usos por hora', n: true }, { t: `Ouro por hora (${pct(cr.limiar)})`, n: true }, { t: `Ouro por hora (${pct(cr.limiarSugerido)})`, n: true }], linhasCura, '')}
  <p class="caca-nota">Vida máxima: ${inteiro(cr.maxHp)}. Poção pequena pode não dar conta do dano.</p>` : '';
  return `<div class="blocos-lado"><section>${ausencia}</section>${custos ? `<section>${custos}</section>` : ''}</div>${cura}<div class="blocos-lado"><section><h3 class="conta-sub">Pokébolas</h3>${tabela(cab, bolas, 'Esperando o jogo.')}</section>
  <section><h3 class="conta-sub">Poções</h3>${tabela(cab, itens(e.pocoes), 'Nenhuma poção na bolsa.')}</section>
  ${e.revives.length ? `<section><h3 class="conta-sub">Revives</h3>${tabela(cab, itens(e.revives), '')}</section>` : ''}</div>`;
}

function abaOnline(d) {
  const o = d.online;
  return `<div class="caca-resumo">
    <div><span class="rotulo">Nesta abertura do hub</span><b>${horasMs(o.sessaoMs)}</b><span class="rotulo">conexão leve online</span></div>
    <div><span class="rotulo">Hoje</span><b>${horasMs(o.hojeMs)}</b><span class="rotulo">desde a meia-noite</span></div>
    <div><span class="rotulo">Últimos 7 dias</span><b>${horasMs(o.semanaMs)}</b><span class="rotulo"></span></div>
    <div><span class="rotulo">Total no hub</span><b>${horasMs(o.totalMs)}</b><span class="rotulo">desde esta versão</span></div>
  </div>
  <p class="caca-nota">Conta o tempo conectado pelo hub.</p>`;
}

const ABAS = { xp: abaXp, capturas: abaCapturas, estoque: abaEstoque, bolsa: abaBolsa, online: abaOnline };
async function desenharContaDialogo() {
  if (!contaDialogo.open || !contaAtual) return;
  if (digitandoFiltro(contaDialogo)) return;
  const d = await window.hub.detalhesDaConta(contaAtual);
  if (!contaDialogo.open) return;
  $('conta-titulo').textContent = `Conta · ${contaAtual}`;
  const rolagem = $('conta-rolagem').scrollTop;
  trocarHTML($('conta-corpo'), d.ok ? ABAS[contaAba](d) : `<div class="caca-estado">${esc(d.erro)}</div>`);
  $('conta-corpo').querySelectorAll('.barra-nivel span[data-pct]').forEach((b) => { b.style.width = `${b.dataset.pct}%`; });
  aplicarMedidas($('conta-corpo'));
  const chipsDaAba = contaAba === 'capturas' ? [
    { id: 'shiny', rotulo: 'Só shiny', teste: (tr) => tr.dataset.shiny === '1' },
    { id: 'mercado', rotulo: 'Nota 3,5+ (Mercado)', teste: (tr) => Number(tr.dataset.nota) >= 3.5 },
  ] : [];
  $('conta-corpo').querySelectorAll('table.caca-tabela').forEach((t, i) => ligarTabela(t, `conta:${contaAba}:${i}`, { chips: contaAba === 'capturas' ? chipsDaAba : [], minFiltro: contaAba === 'capturas' ? 8 : 10 }));
  if (contaAba === 'conta' && d.ok) desenharPlano(d.painel);
  if (contaAba === 'historico' && d.ok && $('historico-area') && !$('historico-area').dataset.pedido) { $('historico-area').dataset.pedido = '1'; carregarHistorico(); }
  if (contaAba === 'discord' && !$('discord-codigo')?.value && document.activeElement?.id !== 'discord-codigo') desenharDiscord();
  $('conta-rolagem').scrollTop = rolagem;
}

function abrirConta(aba = 'xp') {
  if (!contaAtual) return;
  const trocouAba = contaAba !== aba || !contaDialogo.open;
  contaAba = aba;
  $('reab-area').hidden = aba !== 'estoque';
  $('loja-area').hidden = aba !== 'estoque';
  $('discord-area').hidden = aba !== 'discord';
  $('plano-area').hidden = aba !== 'conta';
  if (aba === 'discord' && trocouAba) desenharDiscord();
  if (aba === 'conta' && trocouAba) { planoIniciado = false; }
  if (aba === 'estoque' && trocouAba) desenharReab();
  if (aba === 'historico') $('conta-corpo').__html = null; // monta de novo (outra conta, ou o período que mudou)
  document.querySelectorAll('#conta-dialogo [data-aba]').forEach((b) => { b.setAttribute('aria-selected', String(b.dataset.aba === aba)); b.tabIndex = b.dataset.aba === aba ? 0 : -1; });
  if (!contaDialogo.open) { window.hub.sobreposicao(true); contaDialogo.showModal(); }
  desenharContaDialogo();
  clearInterval(contaTimer);
  contaTimer = setInterval(desenharContaDialogo, 5000);
}
document.querySelectorAll('#conta-dialogo [data-aba]').forEach((b) => b.addEventListener('click', () => abrirConta(b.dataset.aba)));
// Abas das janelas: setas esquerda/direita trocam de aba (como nas abas do sistema).
document.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const lista = document.activeElement?.closest?.('.abas[role="tablist"]');
  if (!lista) return;
  const abas = [...lista.querySelectorAll('[role="tab"]')];
  const i = abas.indexOf(document.activeElement);
  const alvo = abas[(i + (e.key === 'ArrowRight' ? 1 : -1) + abas.length) % abas.length];
  e.preventDefault();
  alvo.focus();
  alvo.click();
});
for (const id of ['estoque-pocoes', 'estoque-bolas', 'estoque-online', 'ver-capturas']) $(id).addEventListener('click', (e) => abrirConta(e.currentTarget.dataset.aba));
$('conta-fechar').addEventListener('click', () => contaDialogo.close());
contaDialogo.addEventListener('close', () => { clearInterval(contaTimer); window.hub.sobreposicao(false); });

// ---------- barra lateral ----------
// Aberta (nomes à vista) em janelas largas, ou trilho de ícones: no trilho, cada grupo abre uma lista ao lado.
const lateral = $('lateral');
let lateralPref = null; // true/false escolhido por você; null = pelo tamanho da janela
const LARGURA_ABERTA = 1280;
function modoDaLateral() {
  const quer = lateralPref ?? innerWidth >= 1400;
  return quer && innerWidth >= LARGURA_ABERTA ? 'aberta' : 'trilho';
}
function aplicarLateral() {
  const modo = modoDaLateral();
  if (lateral.dataset.modo === modo) return;
  fecharGrupoLateral();
  lateral.dataset.modo = modo;
  $('lat-alternar').setAttribute('aria-expanded', String(modo === 'aberta'));
  const rotulo = modo === 'aberta' ? 'Só os ícones' : (innerWidth >= LARGURA_ABERTA ? 'Mostrar os nomes' : 'Janela estreita: abra os grupos pelos ícones');
  $('lat-alternar').title = rotulo;
  $('lat-alternar').setAttribute('aria-label', rotulo);
  // A tela do jogo e as lives são posicionadas pela página: avisa que o espaço mudou.
  requestAnimationFrame(() => {
    ultimosLimites = '';
    if (!dados) return;
    enviarLimitesDasLives();
    enviarLimitesDoVisor();
  });
}
let grupoAberto = null;
// 1.3: barra lateral aberta em sanfona: um grupo aberto por vez (todos abertos passavam da altura da janela).
function expandirGrupo(g, guardar = true) {
  const abrir = g && !g.classList.contains('expandido');
  for (const x of lateral.querySelectorAll('.lat-grupo')) {
    const sim = abrir && x === g;
    x.classList.toggle('expandido', sim);
    x.querySelector('.lat-cabeca')?.setAttribute('aria-expanded', String(sim || (lateral.dataset.modo === 'trilho' && x === grupoAberto)));
  }
  if (guardar) { try { localStorage.setItem('lat-grupo', abrir ? g.dataset.grupo : ''); } catch { /* sem armazenamento */ } }
}
try { const g = localStorage.getItem('lat-grupo') ?? 'cacar'; if (g) expandirGrupo(lateral.querySelector(`.lat-grupo[data-grupo="${g}"]`), false); } catch { /* sem armazenamento */ }
function fecharGrupoLateral() {
  if (!grupoAberto) return;
  grupoAberto.classList.remove('aberto');
  grupoAberto.querySelector('.lat-cabeca')?.setAttribute('aria-expanded', 'false');
  grupoAberto = null;
  window.hub.sobreposicao(!!document.querySelector('dialog[open]'));
}
function abrirGrupoLateral(g) {
  if (grupoAberto === g) { fecharGrupoLateral(); return; }
  fecharGrupoLateral();
  grupoAberto = g;
  g.classList.add('aberto');
  const cab = g.querySelector('.lat-cabeca');
  cab.setAttribute('aria-expanded', 'true');
  const lista = g.querySelector('.lat-itens');
  // Alinha a lista com o ícone, sem passar do fim da janela.
  const r = cab.getBoundingClientRect();
  lista.style.top = '0px';
  const alto = lista.offsetHeight;
  lista.style.top = `${Math.max(72, Math.min(r.top, innerHeight - alto - 52))}px`;
  // A lista desce por cima da tela do jogo e das lives (que ficam acima da página): esconde enquanto ela está aberta.
  window.hub.sobreposicao(true);
  lista.querySelector('button:not(.lat-titulo-flutuante)')?.focus();
}
function executarAcao(acao) {
  const [tipo, qual] = (acao ?? '').split(':');
  if (tipo === 'caca') abrirCaca(qual);
  else if (tipo === 'conta') abrirConta(qual);
  else if (tipo === 'registro') abrirRegistro();
  else if (tipo === 'mercado') abrirMercado('itens');
  else if (tipo === 'mercado-pokemon') abrirMercado('pokemon');
  else if (tipo === 'mercado-auto') abrirMercado('auto');
  else if (tipo === 'prefs') abrirPrefs();
  else if (tipo === 'auto') abrirAutomacoes();
  else if (tipo === 'flutuante') alternarFlutuante();
  else if (tipo === 'atalhos') abrirAtalhos();
  else if (tipo === 'ranking') abrirRanking();
  else if (tipo === 'poder') window.abrirSimulador();
  else if (tipo === 'financas') abrirFinancas(qual);
  else if (tipo === 'galeria') abrirGaleria();
  else if (tipo === 'precos') abrirPrecos(qual);
  else if (['atividade', 'pontos', 'objetivos', 'voto', 'monitor', 'passe', 'novidades', 'problema'].includes(tipo)) abrirAlvo(tipo);
}
lateral.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'lat-alternar') {
    if (innerWidth < LARGURA_ABERTA) return;
    lateralPref = lateral.dataset.modo !== 'aberta';
    window.hub.salvarLateral(lateralPref);
    aplicarLateral();
    return;
  }
  if (b.dataset.abre) {
    if (lateral.dataset.modo === 'trilho') abrirGrupoLateral(b.closest('.lat-grupo'));
    else expandirGrupo(b.closest('.lat-grupo'));
    return;
  }
  fecharGrupoLateral();
  if (b.dataset.link) { window.hub.abrirGuia(b.dataset.link); return; }
  if (b.dataset.acao) executarAcao(b.dataset.acao);
});
document.addEventListener('click', (e) => { if (grupoAberto && !e.target.closest('.lat-grupo.aberto')) fecharGrupoLateral(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && grupoAberto) { const cab = grupoAberto.querySelector('.lat-cabeca'); fecharGrupoLateral(); cab?.focus(); return; }
  if (!grupoAberto || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
  const itens = [...grupoAberto.querySelectorAll('.lat-itens button')];
  const i = itens.indexOf(document.activeElement);
  const alvo = e.key === 'Home' ? itens[0] : e.key === 'End' ? itens.at(-1) : itens[(i + (e.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length];
  if (alvo) { e.preventDefault(); alvo.focus(); }
});
addEventListener('resize', () => aplicarLateral());
window.hub.lerPrefs().then((p) => { lateralPref = typeof p?.lateralAberta === 'boolean' ? p.lateralAberta : null; lateral.dataset.modo = ''; aplicarLateral(); }).catch(() => aplicarLateral());
aplicarLateral();

// Relatório flutuante e monitor (rodapé e lateral).
async function alternarFlutuante() {
  const aberto = await window.hub.alternarFlutuante();
  for (const id of ['lat-flutuante', 'rodape-flutuante']) $(id).setAttribute('aria-pressed', String(!!aberto));
}
$('rodape-flutuante').addEventListener('click', () => alternarFlutuante());
$('memoria').addEventListener('click', () => abrirMonitor());

// ---------- apoie o projeto (Pix) ----------
const apoieDialogo = $('apoie');
$('abrir-apoie').addEventListener('click', async () => {
  if (apoieDialogo.open) return;
  $('apoie-status').textContent = '';
  window.hub.sobreposicao(true);
  apoieDialogo.showModal();
  const d = await window.hub.apoio().catch(() => null);
  $('apoie-chave').textContent = d?.chave ?? '—';
});
$('apoie-fechar').addEventListener('click', () => apoieDialogo.close());
$('apoie-copiar-ref').addEventListener('click', async () => {
  const ok = await window.hub.indicacao('copiar').catch(() => false);
  $('apoie-ref-status').textContent = ok ? 'Link copiado.' : 'Não deu para copiar; selecione o link acima.';
});
$('apoie-abrir-ref').addEventListener('click', () => window.hub.indicacao('abrir'));
apoieDialogo.addEventListener('close', () => window.hub.sobreposicao(false));
for (const [id, qual, texto] of [['apoie-copiar-codigo', 'codigo', 'Código copiado. No banco, abra Pix > Copia e cola.'], ['apoie-copiar-chave', 'chave', 'Chave copiada: cole no app do banco, em Pix > Transferir > E-mail.']]) {
  $(id).addEventListener('click', async () => {
    const ok = await window.hub.copiarApoio(qual).catch(() => false);
    $('apoie-status').textContent = ok ? texto : 'Não deu para copiar; digite a chave mostrada acima.';
  });
}

// ---------- automações do próprio jogo (bola, poção e revive automáticos) ----------
const autoDialogo = $('automacoes');
let autoDados = null;
let autoMudando = false;
function chipAuto(tipo, x, icone) {
  return `<button type="button" class="auto-chip${x.marcado ? ' on' : ''}${x.qtd ? '' : ' vazio'}" data-auto-${tipo}="${x.id}" aria-pressed="${x.marcado}" title="${esc(x.nome)}${x.qtd ? '' : ' (acabou)'}${x.eficiencia ? ` · eficiência ${String(x.eficiencia).replace('.', ',')}` : ''}">${icone}<span class="auto-chip-nome">${esc(x.nome)}</span><span class="q">${inteiro(x.qtd)}</span></button>`;
}
function desenharAutomacoes() {
  const d = autoDados;
  const selo = $('auto-vip');
  if (!d?.ok) {
    selo.hidden = true;
    $('auto-corpo').innerHTML = `<div class="caca-estado">${esc(d?.motivo ?? 'Lendo as automações da conta…')}</div>`;
    return;
  }
  selo.hidden = false;
  selo.classList.toggle('ativo', !!d.vip.ativo);
  selo.textContent = d.vip.ativo ? (d.vip.permanente ? 'VIP permanente' : 'VIP') : 'sem VIP';
  const vip = d.vip.ativo;
  const modo = (v, rot, dica) => `<button type="button" data-auto-modo="${v}" aria-pressed="${d.bola.modo === v}"${v !== 'desligada' && !vip ? ' disabled' : ''} title="${esc(dica)}">${rot}</button>`;
  const desab = autoMudando ? ' aria-busy="true"' : '';
  $('auto-corpo').innerHTML = `
    ${d.online ? '' : '<p class="auto-aviso">Conta fora da conexão leve: mude pela tela do jogo.</p>'}
    <section class="auto-bloco"${desab}>
      <h3 class="conta-sub">Arremessar bola</h3>
      <div class="caca-ordem" role="group" aria-label="Modo da bola automática">
        ${modo('desligada', 'Desligada', 'Não arremessa bola sozinho')}${modo('semParar', 'Sem parar', 'Arremessa em todo selvagem derrotado')}${modo('ateCapturar', 'Até capturar', 'Arremessa até capturar um de cada espécie')}
      </div>
      ${vip ? '' : `<p class="caca-nota fica">A bola automática precisa do VIP.${d.bola.salvaSemVip ? ' Está ligada, mas parada sem VIP.' : ''}</p>`}
      <p class="auto-rotulo">Bolas para usar:</p>
      <div class="auto-chips">${d.bolas.map((b) => chipAuto('bola', b, icBola(b.id, 20))).join('') || '<span class="espera">O jogo ainda não mandou o catálogo de bolas.</span>'}</div>
    </section>
    <section class="auto-bloco"${desab}>
      <h3 class="conta-sub">Poção automática</h3>
      <label class="chave"><input type="checkbox" id="auto-pocao"${d.pocao.ligada ? ' checked' : ''}> Usar poção sozinho</label>
      <label class="auto-limiar">Usar quando a vida cair abaixo de <input type="range" id="auto-limiar" min="10" max="100" step="10" value="${d.pocao.limiarPct}"> <b id="auto-limiar-val">${d.pocao.limiarPct}%</b></label>
      <div class="auto-chips">${d.pocao.itens.map((i) => chipAuto('pocao', i, icItem(i.id, 20))).join('') || '<span class="espera">Sem poções no catálogo.</span>'}</div>
    </section>
    <section class="auto-bloco"${desab}>
      <h3 class="conta-sub">Revive automático</h3>
      <label class="chave"><input type="checkbox" id="auto-revive"${d.revive.ligado ? ' checked' : ''}> Usar revive sozinho</label>
      <div class="auto-chips">${d.revive.itens.map((i) => chipAuto('revive', i, icItem(i.id, 20))).join('') || '<span class="espera">Sem revives no catálogo.</span>'}</div>
    </section>
    <section class="auto-bloco"${desab}>
      <h3 class="conta-sub">Voltar à hunt</h3>
      <label class="chave"><input type="checkbox" id="auto-voltar"${d.voltarHunt ? ' checked' : ''}> Voltar sozinho depois de curar no Centro</label>
    </section>
    <section class="auto-bloco auto-todas">
      <button type="button" class="botao-pequeno" id="auto-todas"${autoConfirmarTodas ? ' data-confirmar="true"' : ''}>${autoConfirmarTodas ? 'Confirmar: copiar para as outras contas' : 'Copiar para as outras contas'}</button>
      <span class="caca-nota fica">${autoConfirmarTodas ? 'Só as contas online. Sem VIP, a bola automática vai desligada.' : ''}</span>
    </section>`;
}
async function lerAutomacoes() {
  autoDados = await window.hub.lerAutomacoes(contaAtual).catch((e) => ({ ok: false, motivo: e.message }));
  desenharAutomacoes();
}
async function mudarAutomacoes(pedido, texto) {
  if (autoMudando) return;
  autoMudando = true;
  $('auto-status').textContent = `${texto}…`;
  const r = await window.hub.mudarAutomacoes(contaAtual, pedido).catch((e) => ({ ok: false, motivo: e.message }));
  autoMudando = false;
  if (r?.ok) {
    autoDados = r;
    $('auto-status').textContent = r.pendente ? `${texto}: enviado; o jogo ainda não confirmou.` : `${texto}: feito.`;
  } else {
    $('auto-status').textContent = `Não mudou: ${r?.motivo ?? 'erro'}`;
  }
  desenharAutomacoes();
}
function abrirAutomacoes() {
  if (!contaAtual || autoDialogo.open) return;
  autoDados = null;
  $('auto-status').textContent = '';
  window.hub.sobreposicao(true);
  autoDialogo.showModal();
  desenharAutomacoes();
  lerAutomacoes();
}
$('abrir-auto').addEventListener('click', abrirAutomacoes);
$('auto-fechar').addEventListener('click', () => autoDialogo.close());
autoDialogo.addEventListener('close', () => window.hub.sobreposicao(false));
let autoConfirmarTodas = false;
autoDialogo.addEventListener('click', async (e) => {
  const d = autoDados;
  if (!d?.ok) return;
  if (e.target.closest('#auto-todas')) {
    // Dois passos: o primeiro clique explica, o segundo copia.
    if (!autoConfirmarTodas) { autoConfirmarTodas = true; desenharAutomacoes(); return; }
    autoConfirmarTodas = false;
    $('auto-status').textContent = 'Copiando para as outras contas…';
    const r = await window.hub.aplicarAutomacoesEmTodas(contaAtual).catch((er) => ({ ok: false, motivo: er.message }));
    $('auto-status').textContent = r?.ok
      ? (r.resultado.length ? r.resultado.map((x) => `${x.nick}: ${x.ok ? (x.semBola ? 'feito (sem VIP: bola automática desligada)' : 'feito') : `não mudou (${x.motivo})`}`).join(' · ') : 'Não há outras contas no hub.')
      : `Não copiou: ${r?.motivo ?? 'erro'}`;
    desenharAutomacoes();
    return;
  }
  if (autoConfirmarTodas && !e.target.closest('#auto-todas')) { autoConfirmarTodas = false; }
  const modo = e.target.closest('[data-auto-modo]');
  if (modo && !modo.disabled) {
    const v = modo.dataset.autoModo;
    if (v === d.bola.modo) return;
    return mudarAutomacoes({ autoBallSemParar: v === 'semParar', autoBallAteCapturar: v === 'ateCapturar' }, v === 'desligada' ? 'Desligando a bola automática' : 'Ligando a bola automática');
  }
  const alternar = (lista, id) => {
    const marcados = lista.filter((x) => x.marcado).map((x) => x.id);
    return marcados.includes(id) ? marcados.filter((x) => x !== id) : [...marcados, id];
  };
  const b = e.target.closest('[data-auto-bola]');
  if (b) return mudarAutomacoes({ ballIds: alternar(d.bolas, Number(b.dataset.autoBola)) }, 'Trocando as bolas');
  const p = e.target.closest('[data-auto-pocao]');
  if (p) return mudarAutomacoes({ potionIds: alternar(d.pocao.itens, Number(p.dataset.autoPocao)) }, 'Trocando as poções');
  const r = e.target.closest('[data-auto-revive]');
  if (r) return mudarAutomacoes({ reviveIds: alternar(d.revive.itens, Number(r.dataset.autoRevive)) }, 'Trocando os revives');
});
autoDialogo.addEventListener('input', (e) => { if (e.target.id === 'auto-limiar') $('auto-limiar-val').textContent = `${e.target.value}%`; });
autoDialogo.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'auto-pocao') mudarAutomacoes({ autoPotion: t.checked }, t.checked ? 'Ligando a poção automática' : 'Desligando a poção automática');
  else if (t.id === 'auto-revive') mudarAutomacoes({ autoRevive: t.checked }, t.checked ? 'Ligando o revive automático' : 'Desligando o revive automático');
  else if (t.id === 'auto-voltar') mudarAutomacoes({ autoVoltarHunt: t.checked }, t.checked ? 'Ligando a volta à hunt do jogo' : 'Desligando a volta à hunt do jogo');
  else if (t.id === 'auto-limiar') mudarAutomacoes({ hpLimiar: Number(t.value) / 100 }, `Poção abaixo de ${t.value}% de vida`);
});

// ---------- tela do jogo: zoom e expandir ----------
let zoomPadrao = 100;
function escreverZoom(z) {
  const pct = Math.round(z * 100);
  $('zoom-valor').textContent = `${pct}%`;
  // "Usar sempre" só aparece quando o zoom de agora é diferente do que o jogo usa ao abrir.
  porOculto($('zoom-fixar'), pct === zoomPadrao);
}
async function mostrarZoom() {
  zoomPadrao = (await window.hub.lerPrefs().catch(() => null))?.jogo?.zoom ?? 100;
  escreverZoom(zoomPadrao / 100);
}
async function zoom(passo) {
  if (window.jogosLado.ligado()) { window.jogosLado.zoom(passo); return; }
  escreverZoom(await window.hub.zoomDoJogo(passo));
}
$('zoom-menos').addEventListener('click', () => zoom(-1));
$('zoom-mais').addEventListener('click', () => zoom(1));
$('zoom-valor').addEventListener('dblclick', () => zoom(0));
$('zoom-fixar').addEventListener('click', async () => {
  zoomPadrao = await window.hub.zoomPadrao();
  escreverZoom(zoomPadrao / 100);
  $('zoom-menos').focus();
});
// A barra dos botões pode ter uma ou duas linhas: o jogo expandido termina onde ela começa.
new ResizeObserver(([x]) => {
  document.documentElement.style.setProperty('--alto-barra', `${Math.ceil(x.target.offsetHeight)}px`);
  requestAnimationFrame(enviarLimitesDoVisor);
}).observe(document.querySelector('.aparelho-botoes'));
let jogoExpandido = null; // a conta com o jogo ocupando a janela
function mostrarExpandido(sim) {
  if (document.body.classList.contains('jogo-expandido') === sim) return;
  document.body.classList.toggle('jogo-expandido', sim);
  $('expandir-jogo').setAttribute('aria-pressed', String(sim));
  $('expandir-jogo').textContent = sim ? 'Reduzir' : 'Expandir';
  window.hub.expandirJogo(sim);
  requestAnimationFrame(enviarLimitesDoVisor);
}
function expandirJogo(sim) {
  jogoExpandido = sim ? contaAtual : null;
  mostrarExpandido(sim);
}
$('expandir-jogo').addEventListener('click', () => expandirJogo(!document.body.classList.contains('jogo-expandido')));
document.addEventListener('keydown', (e) => {
  if (!jogosAbertos().length || !e.ctrlKey) return;
  if (e.key === '+' || e.key === '=') { e.preventDefault(); zoom(1); }
  if (e.key === '-') { e.preventDefault(); zoom(-1); }
  if (e.key === '0') { e.preventDefault(); zoom(0); }
});


// ---------- reabastecer sozinho (na aba Poções e bolas) ----------
// O formulário é montado só ao abrir a aba e ao salvar: a atualização de 5 s da aba não apaga o que você digita.
async function desenharReab() {
  const area = $('reab-area');
  const d = await window.hub.lerReabastecer(contaAtual);
  desenharLoja(d);
  if (!d?.ok) { area.innerHTML = ''; return; }
  const custo = (r) => (r.preco ? `${inteiro(r.comprar * r.preco)} de ouro por compra` : 'preço não encontrado na loja');
  const op = d.opcoes ?? { bolas: [], pocoes: [], revives: [] };
  const grupo = (rotulo, lista, r) => (lista.length ? `<optgroup label="${rotulo}">${lista.map((o) => `<option value="${o.kind}:${o.id}"${o.kind === r.kind && o.id === r.id ? ' selected' : ''}>${esc(o.nome)} · ${inteiro(o.preco)}${o.efeito ? ` · ${esc(o.efeito)}` : ''}</option>`).join('')}</optgroup>` : '');
  const naLista = (r) => [...op.bolas, ...op.pocoes, ...op.revives].some((o) => o.kind === r.kind && o.id === r.id);
  const escolha = (r, i) => `<select class="reab-item" data-regra="${i}" data-campo="item" aria-label="Item da regra ${i + 1}">${naLista(r) ? '' : `<option value="${r.kind}:${r.id}" selected>${esc(r.nome)}</option>`}${grupo('Poções', op.pocoes, r)}${grupo('Revives', op.revives, r)}${grupo('Pokébolas', op.bolas, r)}</select>`;
  const regras = d.regras.map((r, i) => `
    <div class="reab-regra">
      <label class="reab-liga"><input type="checkbox" data-regra="${i}" data-campo="ligado"${r.ligado ? ' checked' : ''} aria-label="Ligar a regra de ${esc(r.nome)}"></label>
      ${escolha(r, i)}
      <button type="button" class="reab-tirar" data-regra="${i}" aria-label="Tirar a regra de ${esc(r.nome)}" title="Tirar esta regra">×</button>
      <label>quando tiver menos de <input type="text" inputmode="numeric" class="campo-num" data-regra="${i}" data-campo="abaixoDe" value="${inteiro(r.abaixoDe)}"></label>
      <label>comprar <input type="text" inputmode="numeric" class="campo-num" data-regra="${i}" data-campo="comprar" value="${inteiro(r.comprar)}"></label>
      <small>na bolsa: ${inteiro(r.estoque)} · ${custo(r)}${r.pendente ? ' · compra feita, conferindo o estoque' : ''}</small>
    </div>`).join('');
  const historico = d.historico.map((h) => `<li>${hora(h.em)} · ${inteiro(h.qtd)} ${esc(h.nome)} por ${inteiro(h.custo)} de ouro ${h.manual ? '<span class="contagem-mini">compra sua</span> ' : ''}${h.confirmado === true ? '<span class="risco-ok">entrou no estoque</span>' : h.confirmado === false ? '<span class="risco-alto">não apareceu no estoque</span>' : h.semProva ? '<span class="espera">sem confirmação (a conexão caiu)</span>' : '<span class="espera">conferindo…</span>'}</li>`).join('');
  area.innerHTML = `
    <div class="reab-cabeca">
      <h3 class="conta-sub" id="reab-titulo">Reabastecer sozinho${dados?.contas?.length > 1 ? ` em ${esc(contaAtual)}` : ''}</h3>
      <button type="button" class="modo-leve" id="reab-ativo" aria-pressed="${d.config.ativo}"><span class="modo-leve-chave" aria-hidden="true"></span><span>${d.config.ativo ? 'Ligado' : 'Desligado'}</span></button>
    </div>
    <p class="caca-nota reab-explica">Compra na loja de ouro, nunca com diamantes. Com o jogo aberto, espera.${dados?.contas?.length > 1 ? ' As regras valem para todas as contas; ligue em cada uma.' : ''}</p>
    ${regras}
    ${d.regras.length < 6 ? '<button type="button" class="botao reab-mais" id="reab-mais">+ Adicionar item</button>' : ''}
    <div class="reab-limites">
      <label>Gastar no máximo <input type="text" inputmode="numeric" class="campo-num" id="reab-max" value="${inteiro(d.config.ouroMaxPorDia)}"> de ouro por dia</label>
      <label>Manter sempre pelo menos <input type="text" inputmode="numeric" class="campo-num" id="reab-reserva" value="${inteiro(d.config.reservaOuro)}"> de ouro</label>
      <small>Gasto hoje: ${inteiro(d.gastoHoje)}${d.parado ? ' · Parar tudo está ligado: nada é comprado' : ''}${!d.online ? ' · conta fora da conexão leve: nada é comprado agora' : ''}</small>
    </div>
    ${d.projecao ? `<p class="${d.projecao.passa ? 'conta-aviso' : 'caca-nota fica'} reab-projecao" id="reab-projecao">Precisa de uns ${inteiro(d.projecao.porDia)} de ouro por dia; o limite é ${inteiro(d.projecao.limite)}.${d.projecao.passa ? ' O estoque vai acabar: aumente o limite ou troque o item.' : ''}</p>` : ''}
    ${d.avisos.length ? `<p class="conta-aviso">${d.avisos.map(esc).join(' · ')}</p>` : ''}
    <div class="reab-acoes"><button type="button" class="botao botao-claro" id="reab-salvar">Salvar</button><span class="espera" id="reab-salvo"></span></div>
    ${historico ? `<h3 class="conta-sub">Últimas compras</h3><ul class="reab-historico">${historico}</ul>` : ''}`;
  area.dataset.ativo = String(d.config.ativo);
  area.regras = d.config.regras;
  area.limites = { ouroMaxPorDia: d.config.ouroMaxPorDia, reservaOuro: d.config.reservaOuro };
  area.opcoes = op;
  area.querySelectorAll('.reab-tirar').forEach((b) => b.addEventListener('click', () => {
    salvarReab(lerRegrasDaTela().filter((_, i) => i !== Number(b.dataset.regra)));
  }));
  $('reab-mais')?.addEventListener('click', () => {
    const atuais = lerRegrasDaTela();
    const usado = new Set(atuais.map((r) => `${r.kind}:${r.id}`));
    const livre = [...op.pocoes, ...op.revives, ...op.bolas].find((o) => !usado.has(`${o.kind}:${o.id}`));
    if (!livre) return;
    salvarReab([...atuais, { kind: livre.kind, id: livre.id, nome: livre.nome, ligado: false, abaixoDe: 1000, comprar: 1000 }]);
  });
  $('reab-ativo').addEventListener('click', (e) => {
    const ligar = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(ligar));
    e.currentTarget.lastElementChild.textContent = ligar ? 'Ligado' : 'Desligado';
    area.dataset.ativo = String(ligar);
    salvarReab();
  });
  $('reab-salvar').addEventListener('click', () => salvarReab());
}

const NUMERO_ILEGIVEL = 'Confira os números: o campo que não deu para ler ficou como estava.';
const ilegivel = (el) => !!el?.value.trim() && window.lerInteiroDigitado(el.value) == null;
// Valor inteiro de um campo; se não der para ler ("abc", "1.00"), fica o anterior.
const lerCampo = (el, anterior) => window.lerInteiroDigitado(el?.value) ?? anterior;

// As regras como estão na tela (item escolhido, ligado, limites), na ordem da lista.
function lerRegrasDaTela() {
  const area = $('reab-area');
  return (area.regras ?? []).map((r, i) => {
    const campo = (c) => area.querySelector(`[data-regra="${i}"][data-campo="${c}"]`);
    if (!campo('ligado')) return r; // regra nova, ainda sem linha na tela
    const [kind, id] = (campo('item')?.value ?? `${r.kind}:${r.id}`).split(':');
    const o = [...(area.opcoes?.pocoes ?? []), ...(area.opcoes?.revives ?? []), ...(area.opcoes?.bolas ?? [])].find((x) => x.kind === kind && x.id === Number(id));
    return { ...r, kind, id: Number(id), nome: o?.nome ?? r.nome, ligado: campo('ligado').checked, abaixoDe: lerCampo(campo('abaixoDe'), r.abaixoDe), comprar: lerCampo(campo('comprar'), r.comprar) };
  });
}

// A lista pronta vem de quem tira ou adiciona uma regra: reler a tela depois disso trocaria os índices.
async function salvarReab(regras = lerRegrasDaTela()) {
  const area = $('reab-area');
  // Número que não dá para entender não vira 0 nem 1: fica o que estava salvo, e a tela avisa.
  const errado = [...area.querySelectorAll('.campo-num')].some((i) => window.lerInteiroDigitado(i.value) == null);
  const config = { ativo: area.dataset.ativo === 'true', ouroMaxPorDia: lerCampo($('reab-max'), area.limites.ouroMaxPorDia), reservaOuro: lerCampo($('reab-reserva'), area.limites.reservaOuro), regras };
  await window.hub.salvarReabastecer(contaAtual, config);
  await desenharReab();
  const aviso = $('reab-salvo');
  if (aviso) aviso.textContent = errado ? NUMERO_ILEGIVEL : 'Salvo.';
}

// Ir para a hunt: primeiro clique pede confirmação, o segundo manda (pelo Guardião). Depois relê o ranking.
$('caca-linhas').addEventListener('click', async (e) => {
  const b = e.target.closest('.ir-hunt');
  if (!b) return;
  if (b.dataset.confirmar !== '1') {
    document.querySelectorAll('.ir-hunt[data-confirmar="1"]').forEach((x) => { x.dataset.confirmar = ''; x.textContent = 'Ir'; });
    b.dataset.confirmar = '1';
    b.textContent = 'Confirmar';
    $('caca-status').textContent = `Clique em Confirmar para ir para ${b.dataset.nome}.`;
    setTimeout(() => { if (b.isConnected && b.dataset.confirmar === '1') { b.dataset.confirmar = ''; b.textContent = 'Ir'; } }, 5000);
    return;
  }
  b.disabled = true;
  b.textContent = 'Indo…';
  $('caca-status').textContent = `Trocando para ${b.dataset.nome}…`;
  const r = await window.hub.irParaHunt(contaAtual, b.dataset.slug);
  $('caca-status').textContent = r.ok ? `Pronto: a conta está caçando em ${b.dataset.nome}.` : `Não trocou: ${r.motivo}`;
  $('caca-status').classList.toggle('erro', !r.ok);
  if (r.ok) setTimeout(consultarCaca, 800); else { b.disabled = false; b.dataset.confirmar = ''; b.textContent = 'Ir'; }
});

// ---------- relógios (aba da conta) ----------
function abaRelogios(d) {
  const agora = Date.now();
  const linhas = (d.relogios ?? []).map((r) => {
    const quando = r.pronto ? '<span class="risco-ok">pronto</span>' : r.ate ? esc(minutosAte(r.ate, agora) ?? 'acabando') : '—';
    const horaFim = r.ate ? new Date(r.ate).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    return `<tr${r.pronto ? ' class="atual"' : ''}><td>${esc(r.grupo)}</td><td class="hunt rel-oque"><b>${esc(r.nome)}</b>${r.detalhe ? ` <small>${esc(r.detalhe)}</small>` : ''}</td><td>${quando}</td><td>${esc(horaFim)}</td></tr>`;
  });
  return `${tabela(['Onde', 'O quê', 'Falta', 'Termina em'], linhas, 'Nenhum relógio correndo agora.')}
  <p class="caca-nota">O que tem hora para acabar ou ficar pronto.</p>`;
}
ABAS.relogios = abaRelogios;

// ---------- aba Conta: treinador, moedas e o pokémon que está caçando (calculado só com a janela aberta) ----------
const dec = (v, casas = 2) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: casas }));
function linhaDeNivel(p, quem) {
  if (!p) return 'sem dados do nível';
  return p.horas != null ? `próximo em ~${duracao(p.horas)}` : `faltam ${inteiro(p.falta)} XP`;
}
function barraDeNivel(p, nome) {
  const v = p ? Math.round(p.pct * 1000) / 10 : 0;
  return `<div class="barra-nivel" role="progressbar" aria-label="${esc(nome)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}"><span data-pct="${v}"></span></div>`;
}
function blocoRemover(d) {
  if ((dados?.contas?.length ?? 0) < 2) return '';
  if (d.principal) return '<p class="caca-nota fica remover-nota">Para remover esta conta, torne outra a principal.</p>';
  return `<div class="remover-conta"><button type="button" class="botao-perigo" id="remover-conta">Remover ${esc(contaAtual)} do hub</button>
    <small class="espera" id="remover-status">A conta no jogo não muda.</small></div>`;
}
// Habilidades do Inicial: a trilha de abates até o Ao2 (150 mil) e o TM (300 mil), em dois trechos.
function blocoInicial(ini) {
  if (!ini) return '';
  if (!ini.temCampo) return `<h3 class="conta-sub">Habilidades do Inicial</h3><p class="caca-nota fica">Esperando os abates do inicial.</p>`;
  const trechos = ini.marcos.map((m, i) => {
    const antes = i ? ini.marcos[i - 1].abates : 0;
    const p = Math.max(0, Math.min(1, (ini.abates - antes) / (m.abates - antes)));
    return `<div class="inicial-trecho${m.ok ? ' ok' : ''}"><span class="inicial-barra" aria-hidden="true"><span data-largura="${(p * 100).toFixed(1)}"></span></span><span class="inicial-marco"><b>${esc(m.nome)}</b> <small>${m.ok ? 'liberado' : `${inteiro(m.abates)} abates`}</small></span></div>`;
  }).join('');
  const falta = ini.proximo
    ? `Faltam ${inteiro(ini.proximo.falta)} abates para o ${esc(ini.proximo.nome)}${ini.horas != null ? ` · ~${duracao(ini.horas)} no ritmo de agora` : ini.ativo ? '' : ' · só contam os abates com o inicial caçando'}.`
    : 'Os dois marcos liberados.';
  return `<h3 class="conta-sub conta-pokemon">${icPk([...(ini.looktypes ?? []), ltDoNome(ini.nome)], 32)}Habilidades do Inicial <small>${esc(ini.nome ?? '')} · ${inteiro(ini.abates)} abates</small></h3>
  <div class="inicial-trilha" role="img" aria-label="${esc(`${inteiro(ini.abates)} abates do inicial; ${ini.liberados} de ${ini.marcos.length} marcos liberados`)}">${trechos}</div>
  <p class="caca-nota fica">${falta}</p>
  <p class="caca-nota">Conta os selvagens que o inicial derruba como ativo.</p><p class="caca-nota">Ao2: cada golpe acerta mais 1 selvagem ao lado (menos na Outland). TM: golpe do tipo dele, com metade do dano de um Z-Move.</p>`;
}
function abaConta(d) {
  const c = d.painel;
  const remover = blocoRemover(d);
  if (!c) return `${remover}<div class="caca-estado">${['sem-nick', 'excluida', 'sessao-invalida', 'banida'].includes(dados?.contas?.find((x) => x.nick === contaAtual)?.status) ? 'Esta conta não entra no jogo: não há estado para mostrar.' : 'Esperando o estado do jogo.'}</div>`;
  const t = c.treinador;
  const pk = c.pokemon;
  const cabeca = `<div class="caca-resumo">
    <div><span class="rotulo">Treinador</span><b>nível ${inteiro(t.nivel)}</b>${barraDeNivel(t.progresso, 'Progresso do nível do treinador')}<span class="rotulo">${esc(linhaDeNivel(t.progresso, 'treinador'))}</span></div>
    <div><span class="rotulo">Ouro</span><b>${inteiro(c.moedas.ouro)}</b><span class="rotulo">${c.ritmo?.ouroH ? `+${inteiro(c.ritmo.ouroH)} por hora` : ''}</span></div>
    <div><span class="rotulo">Gemas</span><b>${inteiro(c.moedas.gemas)}</b><span class="rotulo"></span></div>
    <div><span class="rotulo">Diamantes</span><b>${inteiro(c.moedas.diamantes)}</b><span class="rotulo">o hub nunca gasta</span></div>
  </div>`;
  const conta = `<dl class="conta-lista">
    <div><dt>Pokémons na conta</dt><dd>${inteiro(c.pokemonsNaConta)}</dd></div>
    <div><dt>Caçando em</dt><dd>${c.hunt ? esc(c.hunt.nome) : '—'}${c.hunt?.nivel ? ` <small>nível ${inteiro(c.hunt.nivel)}</small>` : ''}</dd></div>
    ${c.hunt?.xpPorAbate ? `<div><dt>XP base por abate</dt><dd>${inteiro(c.hunt.xpPorAbate)}</dd></div>` : ''}
    ${c.guild?.bonusPct ? `<div><dt>Bônus da guild (ranking)</dt><dd>+${dec(c.guild.bonusPct, 1)}%${c.guild.rank != null ? ` <small>posição ${esc(String(c.guild.rank))}</small>` : ''}</dd></div>` : ''}
    ${c.outlandTier != null ? `<div><dt>Tier do Outland</dt><dd>${esc(String(c.outlandTier))}</dd></div>` : ''}
  </dl>`;
  if (!pk) return `${remover}${cabeca}${conta}${blocoInicial(c.inicial)}<p class="caca-nota fica">Nenhum pokémon ativo no estado do jogo.</p>`;
  const stats = pk.stats.map((s) => `<tr><td>${esc(s.nome)}</td><td class="n">${inteiro(s.valor)}</td><td class="n">${inteiro(s.iv)}</td><td class="n">${s.refino == null ? '—' : inteiro(s.refino)}</td></tr>`);
  const pokemon = `<h3 class="conta-sub conta-pokemon">${icPk([...(pk.looktypes ?? []), ltDoNome(pk.nome)], 48)}${esc(pk.nome)}${pk.shiny ? ` <span class="marca-shiny">${icShiny()} shiny</span>` : ''} <small>${pk.tipos.map((x) => esc(TIPO_PT[x] ?? x)).join(' / ')}</small> <button type="button" class="botao-pequeno" data-abrir-poder>Simular</button></h3>
  <div class="caca-resumo">
    <div><span class="rotulo">Nível</span><b>${inteiro(pk.nivel)}</b>${barraDeNivel(pk.progresso, 'Progresso do nível do pokémon')}<span class="rotulo">${esc(linhaDeNivel(pk.progresso, 'pokémon'))}</span></div>
    <div><span class="rotulo">Vida</span><b>${inteiro(pk.hp)}</b><span class="rotulo">de ${inteiro(pk.maxHp)}${pk.maxHp ? ` (${Math.round((pk.hp / pk.maxHp) * 100)}%)` : ''}</span></div>
    <div><span class="rotulo">Poder</span><b>${inteiro(pk.poder)}</b><span class="rotulo">nota ${dec(pk.nota)}</span></div>
    <div><span class="rotulo">Qualidade</span><b>${dec(pk.qualidade)}</b><span class="rotulo">potência ${inteiro(pk.potencia)} · IV médio ${dec(pk.ivMedio, 1)}</span></div>
  </div>
  ${tabela(['Atributo', { t: 'Valor', n: true }, { t: 'IV', n: true }, { t: 'Refino', n: true }], stats, '')}
  <dl class="conta-lista">
    <div><dt>Item segurado</dt><dd>${pk.item ? esc(pk.item) : 'nenhum'}</dd></div>
    <div><dt>TM elemental</dt><dd>${pk.tmElemental ? esc(String(pk.tmElemental)) : 'nenhum'}${pk.tmAoe ? ' <small>com área</small>' : ''}</dd></div>
    <div><dt>Refino total</dt><dd>${inteiro(pk.refinoTotal)}</dd></div>
    <div><dt>Capturado em</dt><dd>${pk.capturadoEm ? new Date(pk.capturadoEm).toLocaleDateString('pt-BR') : '—'}${pk.inicial ? ' <small>inicial</small>' : ''}</dd></div>
  </dl>`;
  const principal = (dados?.contas?.length ?? 0) > 1
    ? (d.principal ? '<p class="caca-nota fica">★ Conta principal: recebe os bônus das lives.</p>' : '<p><button type="button" class="caca-fechar" id="tornar-principal">Tornar principal</button> <small class="espera">recebe os bônus das lives</small></p>')
    : '';
  return `${principal}${cabeca}${conta}${pokemon}${blocoInicial(c.inicial)}${blocoPvp(d)}${remover}`;
}
ABAS.conta = abaConta;

// ---------- Histórico da conta: 7, 30 ou 90 dias, as hunts e as quedas ----------
let historicoDias = 30;
let historicoCampo = 'xpTr';
let historicoDados = null;
const CAMPOS_HIST = { xpTr: 'XP do treinador', ouro: 'Ouro', abates: 'Abates', capturas: 'Capturas', ms: 'Horas online' };
function abaHistorico() {
  return `<div class="historico-barra"><div class="caca-ordem" role="group" aria-label="Período">${[7, 30, 90].map((n) => `<button type="button" data-hist-dias="${n}" aria-pressed="${historicoDias === n}">${n} dias</button>`).join('')}</div></div>
  <div id="historico-area"><div class="caca-estado">Carregando o histórico…</div></div>`;
}
ABAS.historico = abaHistorico;
ABAS.discord = () => ''; // a aba Discord é toda da seção discord-area (formulário que a atualização de 5 s não apaga)
function graficoDoHistorico(dias, campo) {
  const valor = (d) => (campo === 'ms' ? d.ms / 3_600_000 : d[campo]);
  const max = Math.max(1e-9, ...dias.map(valor));
  const w = 100 / dias.length;
  const fmt = (d) => (campo === 'ms' ? (duracao(d.ms / 3_600_000) ?? '0 min') : inteiro(d[campo]));
  const barras = dias.map((d, i) => {
    const h = (valor(d) / max) * 100;
    return `<rect x="${(i * w + w * 0.14).toFixed(2)}" y="${(100 - h).toFixed(2)}" width="${(w * 0.72).toFixed(2)}" height="${Math.max(h, valor(d) ? 0.8 : 0).toFixed(2)}" rx="0.6"><title>${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)}: ${fmt(d)}</title></rect>`;
  }).join('');
  const marcas = [0, Math.floor((dias.length - 1) / 2), dias.length - 1].map((i) => `<span data-esquerda="${((i + 0.5) * w).toFixed(2)}">${dias[i].dia.slice(8, 10)}/${dias[i].dia.slice(5, 7)}</span>`).join('');
  return `<div class="pontos-grafico historico-grafico"><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="${esc(CAMPOS_HIST[campo])} por dia">${barras}</svg><div class="pontos-eixo">${marcas}</div></div>`;
}
const TEXTO_QUEDA = { caiu: 'caiu', voltou: 'voltou', 'aberta-em-outro-lugar': 'aberta em outro lugar', bloqueada: 'bloqueada pelo servidor', 'sessao-invalida': 'sessão vencida', excluida: 'conta excluída' };
function desenharHistorico() {
  const area = $('historico-area');
  const r = historicoDados;
  if (!area || !r) return;
  if (!r.ok) { area.innerHTML = `<div class="caca-estado">${esc(r.erro ?? 'Sem histórico.')}</div>`; return; }
  const t = r.totais;
  const media = (k, f) => (r.mediaPorDia ? `${f(r.mediaPorDia[k])} por dia` : 'sem dias online');
  const horas = (ms) => duracao(ms / 3_600_000) ?? '0 min';
  const vazio = !r.diasAtivos;
  const hunts = r.hunts.map((h) => `<tr><td class="hunt"><b>${esc(h.nome ?? h.slug.replace(/[-_]/g, ' '))}</b></td><td class="n">${horas(h.ms)}</td><td class="n">${h.abatesH != null ? inteiro(h.abatesH) : '—'}</td><td class="n">${h.xpH != null ? inteiro(h.xpH) : '—'}</td><td class="n">${h.ouroH != null ? inteiro(h.ouroH) : '—'}</td><td class="n">${inteiro(h.dias)}</td></tr>`);
  const quedas = (r.quedas ?? []).map((e) => `<li class="queda-${esc(e.tipo)}"><span class="atividade-hora">${esc(quandoFoi(e.em))}</span><b>${esc(TEXTO_QUEDA[e.tipo] ?? e.tipo)}</b>${e.tipo === 'voltou' && e.ms != null ? `<small>fora por ${esc(e.ms < 60_000 ? `${Math.max(1, Math.round(e.ms / 1000))} s` : horas(e.ms))}</small>` : e.motivo ? `<small>${esc(e.motivo)}</small>` : ''}</li>`).join('');
  area.innerHTML = `<div class="caca-resumo">
      <div><span class="rotulo">XP do treinador</span><b>${compacto(t.xpTr)}</b><span class="rotulo">${media('xpTr', compacto)}</span></div>
      <div><span class="rotulo">Ouro</span><b>${compacto(t.ouro)}</b><span class="rotulo">${media('ouro', compacto)}</span></div>
      <div><span class="rotulo">Capturas</span><b>${inteiro(t.capturas)}</b><span class="rotulo">${inteiro(t.shinies)} shiny · ${inteiro(t.abates)} abates</span></div>
      <div><span class="rotulo">Horas online</span><b>${horas(t.ms)}</b><span class="rotulo">${inteiro(r.diasAtivos)} de ${inteiro(r.periodo)} dias</span></div>
    </div>
    ${vazio ? '<p class="caca-nota fica">Ainda sem dias registrados.</p>' : `
    <div class="historico-barra"><div class="caca-ordem" role="group" aria-label="O que o gráfico mostra">${Object.entries(CAMPOS_HIST).map(([k, n]) => `<button type="button" data-hist-campo="${k}" aria-pressed="${historicoCampo === k}">${esc(n)}</button>`).join('')}</div></div>
    ${graficoDoHistorico(r.dias, historicoCampo)}`}
    <h3 class="conta-sub">Desempenho por hunt</h3>
    ${tabela(['Hunt', { t: 'Tempo', n: true }, { t: 'Abates/h', n: true }, { t: 'XP/h', n: true }, { t: 'Ouro/h', n: true }, { t: 'Dias', n: true }], hunts, 'Nenhuma hunt registrada no período.')}
    <h3 class="conta-sub">Quedas e voltas</h3>
    ${quedas ? `<ol class="quedas-lista">${quedas}</ol>` : '<p class="caca-nota fica">Nenhuma queda registrada.</p>'}
    <p class="caca-nota">Guarda 90 dias. XP/h e ouro/h contam só o tempo caçando em cada hunt.</p>`;
  aplicarMedidas(area);
  area.querySelectorAll('table.caca-tabela').forEach((tb, i) => ligarTabela(tb, `conta:historico:${i}`, { chips: [] }));
}
async function carregarHistorico() {
  if (!contaAtual) return;
  historicoDados = await window.hub.historico(contaAtual, historicoDias);
  desenharHistorico();
}
$('conta-corpo').addEventListener('click', (e) => {
  const d = e.target.closest('[data-hist-dias]');
  if (d) { historicoDias = Number(d.dataset.histDias); $('conta-corpo').querySelectorAll('[data-hist-dias]').forEach((b) => b.setAttribute('aria-pressed', String(b === d))); carregarHistorico(); return; }
  const c = e.target.closest('[data-hist-campo]');
  if (c) { historicoCampo = c.dataset.histCampo; desenharHistorico(); }
});

// ---------- monitor do mercado ----------
const mercadoDialogo = $('mercado');
let mercadoDados = null;
let mercadoAba = 'itens'; // 'itens', 'pokemon' ou 'auto'
let filtroVitrine = null; // filtro escolhido na aba Pokémon, vale no próximo "Ler agora"
const FILTRO_VT = { moeda: '', soShiny: false, notaMin: '', outland: '' };
const mesmoFiltro = (a, b) => a.moeda === b.moeda && !!a.soShiny === !!b.soShiny && String(a.notaMin ?? '') === String(b.notaMin ?? '') && (a.outland ?? '') === (b.outland ?? '');
const textoFiltro = (f) => [f.moeda === 'gold' ? 'só ouro' : f.moeda === 'orb' ? 'só gemas' : 'todas as moedas', f.soShiny ? 'só shiny' : null, f.notaMin ? `nota ${String(f.notaMin).replace('.', ',')}+ agora` : null, f.outland === 'sem' ? 'sem Outland' : f.outland === 'so' ? 'só Outland' : null].filter(Boolean).join(', ');
const moedaTxt = (v) => (v == null ? '—' : inteiro(v));
const revendaTxt = (r) => {
  if (r?.preso) return '<span class="contagem-mini" title="Pedra comprada no Mercado fica presa na conta: dá para usar (evoluir, refinar), mas o jogo não deixa anunciar de novo.">fica presa: não revende</span>';
  const parte = (v, u) => (v == null ? null : `<span class="${v > 0 ? 'risco-ok' : ''}">${comSinal(v)} <small>${u}</small></span>`);
  const partes = [parte(r?.ouro, 'ouro'), parte(r?.gemas, 'gemas')].filter(Boolean);
  return partes.length ? partes.join('<br>') : '—';
};
function desenharMercado(d) {
  mercadoDados = d;
  const auto = mercadoAba === 'auto';
  for (const id of ['mercado-ativo', 'mercado-ler']) $(id).hidden = auto; // são do monitor, não da compra automática
  $('mercado-intervalo').closest('label').hidden = auto;
  $('mercado-titulo').textContent = auto ? 'Compra automática' : 'Monitor do mercado';
  if (auto) {
    for (const b of document.querySelectorAll('#mercado-abas [data-mk-aba]')) { b.setAttribute('aria-selected', String(b.dataset.mkAba === 'auto')); b.tabIndex = b.dataset.mkAba === 'auto' ? 0 : -1; }
    carregarCompraAuto();
    return;
  }
  const ativo = !!d.config.ativo;
  $('mercado-ativo').setAttribute('aria-pressed', String(ativo));
  $('mercado-ativo').lastElementChild.textContent = ativo ? 'Ligado' : 'Desligado';
  $('mercado-intervalo').value = String(d.config.aCadaMin);
  $('mercado-status').textContent = d.lidoEm ? `Última leitura: ${new Date(d.lidoEm).toLocaleTimeString('pt-BR')}.` : 'Ainda sem leitura: aperte Ler agora.';
  const obs = d.observados.map((o, i) => {
    const l = o.linha;
    return `<tr${o.abaixo ? ' class="atual"' : ''}>
      <td class="hunt">${icItem(o.itemId, 22)}<b>${esc(o.nome)}</b>${o.abaixo ? ' <span class="risco-ok">abaixo do seu alvo</span>' : ''}${o.noPiso ? ' <span class="contagem-mini" title="Não conta como abaixo do seu alvo">no preço mínimo (2)</span>' : ''}${o.semDados && d.lidoEm ? ' <span class="contagem-mini">sem anúncio agora</span>' : ''}</td>
      <td class="n">${moedaTxt(l?.minGold)}</td><td class="n">${moedaTxt(l?.mediaGold)}</td>
      <td class="n">${moedaTxt(l?.minOrb)}</td><td class="n">${moedaTxt(l?.mediaOrb)}</td>
      <td class="n">${l ? inteiro(l.anuncios) : '—'}</td>
      <td class="n" data-v="${o.revenda?.ouro ?? o.revenda?.gemas ?? -1e18}">${revendaTxt(o.revenda)}</td>
      <td><input type="text" inputmode="numeric" class="mk-alvo campo-num" data-i="${i}" data-moeda="Gold" value="${o.alvoGold ? inteiro(o.alvoGold) : ''}" placeholder="ouro"></td>
      <td><input type="text" inputmode="numeric" class="mk-alvo campo-num" data-i="${i}" data-moeda="Orb" value="${o.alvoOrb ? inteiro(o.alvoOrb) : ''}" placeholder="gemas"></td>
      <td class="mk-acoes"><button type="button" class="botao-pequeno mk-comprar" data-item="${o.itemId}" data-nome="${esc(o.nome)}" data-moeda="gold"${o.preso ? ' data-preso="1"' : ''}>Comprar</button><button type="button" class="mk-tirar" data-i="${i}" aria-label="Parar de observar ${esc(o.nome)}">×</button></td></tr>`;
  });
  const ordemVd = { excepcional: 0, otimo: 1, bom: 2, justo: 3, caro: 4 };
  const desc = (d.avaliados ?? []).map((x) => `<tr><td class="hunt">${icItem(x.itemId, 22)}<b>${esc(x.nome)}</b></td><td>${x.nomeMoeda}</td><td data-v="${ordemVd[x.veredito?.id] ?? 9}">${seloVeredito(x.veredito)}${x.deSempre ? ` <span class="contagem-mini" title="O menor anúncio está assim há horas (mediana das últimas leituras: ${inteiro(x.medianaRecente)}). É o preço de agora; a média de 7 dias está velha.">preço de sempre</span>` : ''}</td><td class="n">${inteiro(x.min)}</td><td class="n">${inteiro(x.media)}</td><td class="n" data-v="${x.razao}">${x.veredito.pct}%</td><td class="n${x.lucroUn > 0 ? ' risco-ok' : ''}">${x.preso ? '<span class="contagem-mini" title="Pedra comprada no Mercado fica presa na conta: o jogo não deixa anunciar de novo.">presa</span>' : comSinal(x.lucroUn)}</td><td class="n">${inteiro(x.vendidos)}</td><td><button type="button" class="botao-pequeno mk-comprar" data-item="${x.itemId}" data-nome="${esc(x.nome)}" data-moeda="${x.moeda === 'orb' ? 'orb' : 'gold'}"${x.preso ? ' data-preso="1"' : ''}>Comprar</button></td></tr>`);
  for (const b of document.querySelectorAll('#mercado-abas [data-mk-aba]')) { b.setAttribute('aria-selected', String(b.dataset.mkAba === mercadoAba)); b.tabIndex = b.dataset.mkAba === mercadoAba ? 0 : -1; }
  const leitura = '';
  const abaItens = `
    <h3 class="conta-sub">Itens que você observa</h3>
    <div class="mk-adicionar">
      <input type="search" id="mk-busca" list="mk-catalogo" placeholder="Nome do item para observar" autocomplete="off">
      <datalist id="mk-catalogo">${d.catalogo.map((c) => `<option value="${esc(c.nome)}">`).join('')}</datalist>
      <button type="button" class="caca-fechar" id="mk-adicionar">Observar</button>
      <button type="button" class="botao botao-claro" id="mk-salvar">Salvar alvos</button>
    </div>
    ${tabela(['Item', { t: 'Menor em ouro', n: true }, { t: 'Média 7 dias', n: true }, { t: 'Menor em gemas', n: true }, { t: 'Média 7 dias', n: true }, { t: 'Anúncios', n: true }, { t: 'Ganho na revenda', n: true }, 'Alvo em ouro', 'Alvo em gemas', 'Comprar'], obs, 'Nenhum item observado. Escolha um pelo nome acima.')}
    <p class="caca-nota">Revenda: comprar no menor anúncio e vender pela média de 7 dias, sem a taxa.</p>
    <h3 class="conta-sub">Menor anúncio x média de 7 dias</h3>
    ${tabela(['Item', 'Moeda', 'Veredito', { t: 'Menor anúncio', n: true }, { t: 'Média 7 dias', n: true }, { t: 'Contra a média', n: true }, { t: 'Revenda (líquido)', n: true }, { t: 'Vendidos em 7 dias', n: true }, 'Comprar'], desc, d.lidoEm ? 'Nada 15% ou mais abaixo da média agora.' : 'Aparece depois da primeira leitura.')}
    <p class="caca-nota">Veredito pela média de 7 dias: EXCEPCIONAL até 55%, ÓTIMO até 70%, BOM até 85%, JUSTO até 110%.</p><p class="caca-nota">Com menos de 10 vendas na semana, ou preço parado há horas, no máximo BOM.</p>
    <p class="caca-nota">Fora da lista: itens com menos de 10 vendas na semana ou no preço mínimo (2).</p>
    ${leitura}`;
  const tabelaPk = d.precosPk ? `<p class="caca-nota">Tabela de Preços de pokémon: ${d.precosPk.especies} ${d.precosPk.especies === 1 ? 'espécie lida' : 'espécies lidas'}${d.precosPk.fila ? `, ${d.precosPk.fila} na fila` : ''}.</p>` : '';
  const abaPokemon = `${blocoPotencial(d)}${tabelaPk}${leitura}`;
  $('mercado-corpo').innerHTML = mercadoAba === 'pokemon' ? abaPokemon : abaItens;
  const chipsPotencial = [
    { id: 'ganha', rotulo: 'Sobe ao evoluir', teste: (tr) => Number(tr.dataset.ganho) > 0.005 },
    { id: 'seis', rotulo: 'Final 6+', teste: (tr) => Number(tr.dataset.final) >= 6 },
    { id: 'oito', rotulo: 'Final 8+', teste: (tr) => Number(tr.dataset.final) >= 8 },
    { id: 'lucro', rotulo: 'Ganho positivo', teste: (tr) => Number(tr.dataset.lucro) > 0 },
    { id: 'outland', rotulo: 'Outland', teste: (tr) => tr.dataset.outland === '1' },
  ];
  $('mercado-corpo').querySelectorAll('table.caca-tabela').forEach((t, i) => {
    const pk = !!t.closest('.tab-potencial');
    ligarTabela(t, `mercado:${pk ? 'potencial' : i}`, pk ? { rotulo: 'Filtrar pokémon ou vendedor', chips: chipsPotencial } : { rotulo: 'Filtrar itens' });
  });
}

// Pokémon à venda com a maior nota na evolução final (a vitrine do mercado, lida pelo hub).
const moedaPk = (x) => `<span title="${inteiro(x.preco)} ${x.moeda === 'orb' ? 'gemas' : 'ouro'}">${curto(x.preco)}</span> <small class="unid">${x.moeda === 'orb' ? 'gemas' : 'ouro'}</small>`;
function blocoPotencial(d) {
  const p = d.potencial;
  if (!p) return '';
  const nota = (n) => (n == null ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const u = p.ultimaCompleta;
  const status = p.emAndamento
    ? `Lendo a vitrine: página ${inteiro(p.pagina)}${p.paginas ? ` de ${inteiro(p.paginas)}` : ''}.`
    : u ? `Lida às ${hora(u.em)}${p.proximaEm ? `, próxima às ${hora(p.proximaEm)}` : ''}.` : (d.config.ativo ? 'Esperando a primeira leitura.' : 'Ligue o monitor para o hub ler a vitrine.');
  const cortada = u?.cortada ? ` Só os ${inteiro(u.paginas * 24)} de maior nota, de ${inteiro(u.total)}.` : '';
  const unid = (x) => (x.moeda === 'orb' ? 'gemas' : 'ouro');
  const valorPk = (x) => {
    if (x.mercado) return `<span title="Valor de mercado: ${inteiro(x.mercado.valor)} ${unid(x)} (vendas reais dos últimos 30 dias da mesma espécie${x.shiny ? ' shiny' : ''}, pesando nota e nível parecidos). Já sem a taxa do jogo: ${inteiro(x.mercado.liquido)}. ${inteiro(x.mercado.parecidas)} vendas parecidas.">${curto(x.mercado.liquido)}</span>${x.mercado.poucas ? '<small title="Menos de 5 vendas parecidas: o valor é só uma referência.">poucas vendas</small>' : ''}`;
    if (x.precoLido) return `<span class="contagem-mini" title="A Tabela de Preços não tem vendas parecidas em ${unid(x)} desta espécie.">sem vendas</span>`;
    if (!d.config.ativo) return '<span class="contagem-mini" title="Ligue o monitor do mercado para o hub ler a Tabela de Preços.">monitor desligado</span>';
    // Onde a espécie está na fila da Tabela de Preços (uma leitura a cada intervaloS; com a vitrine sendo lida, uma a cada três).
    const passo = (p.precos?.intervaloS ?? 10) * (p.emAndamento ? 3 : 1);
    if (x.filaPos === 0) return '<span class="contagem-mini" title="O hub está lendo a Tabela de Preços desta espécie agora.">lendo agora</span>';
    if (x.filaPos > 0) return `<span class="contagem-mini" title="Na fila da Tabela de Preços: em ~${Math.max(1, Math.round((x.filaPos * passo * 1.5) / 60))} min (cada espécie leva de 1 a 3 consultas).">na fila (${x.filaPos}º)</span>`;
    return '<span class="contagem-mini" title="Entra na fila no próximo minuto: o hub põe 25 espécies por minuto, as do topo da lista primeiro.">aguardando a fila</span>';
  };
  const linhas = (p.melhores ?? []).map((x) => {
    const ganho = x.final.nota - x.notaAtual;
    const mega = x.mega ? `${icPk([x.mega.lt, ltDoNome(x.mega.nome)], 18)}${esc(x.mega.nome)} <b>${nota(x.mega.nota)}</b>` : '—';
    const lucro = x.ganho;
    return `<tr data-moeda="${x.moeda}" data-shiny="${x.shiny ? 1 : 0}" data-final="${x.final.nota}" data-ganho="${ganho}" data-lucro="${lucro ?? ''}" data-outland="${x.outland ? 1 : 0}">
      <td class="hunt">${icPk([x.lt, ltDoNome(x.nome)])}<b>${esc(x.nome ?? `#${x.speciesId}`)}</b>${seloVariante(x.speciesId)}${x.shiny ? ' <span class="contagem-mini">shiny</span>' : ''}</td>
      <td class="n">${x.nivel ?? '—'}</td><td class="n" data-v="${x.potencia}">P${x.potencia}</td>
      <td class="n" data-v="${x.notaAtual}">${nota(x.notaAtual)}</td>
      <td data-v="${x.final.nota}">${x.jaFinal ? '<span class="contagem-mini">já é a final</span> ' : `${icPk([x.final.lt, ltDoNome(x.final.nome)], 18)}${esc(x.final.nome)} `}<b>${nota(x.final.nota)}</b></td>
      <td class="n${ganho > 0.005 ? ' risco-ok' : ''}" data-v="${ganho}">${ganho > 0.005 ? '+' : ''}${nota(ganho)}</td>
      <td data-v="${x.mega?.nota ?? -1}">${mega}</td>
      <td class="n" data-v="${x.moeda === 'orb' ? x.preco * 1e6 : x.preco}">${moedaPk(x)}</td>
      <td class="n quebra" data-v="${x.mercado ? (x.moeda === 'orb' ? x.mercado.liquido * 1e6 : x.mercado.liquido) : -1}">${valorPk(x)}</td>
      <td class="n${lucro > 0 ? ' risco-ok' : ''}" data-v="${lucro ?? -1e18}">${lucro != null ? `<span title="${comSinal(lucro)} ${unid(x)}">${curtoSinal(lucro)}</span> <small class="unid">${unid(x)}</small>` : '—'}</td>
      <td class="vt-vendedor" title="${esc(x.vendedor ?? '')}" translate="no">${esc(x.vendedor ?? '—')}</td>
      <td><button type="button" class="botao-pequeno mk-comprar-pk" data-anuncio="${esc(String(x.id))}">${(x.compravelEm ?? 0) > Date.now() ? 'Em retenção' : 'Comprar'}</button></td></tr>`;
  });
  const ativo = { ...FILTRO_VT, ...p.filtro };
  const esc0 = filtroVitrine ?? ativo;
  const moedaBt = (v, rot) => `<button type="button" data-vt-moeda="${v}" aria-pressed="${esc0.moeda === v}">${rot}</button>`;
  const outBt = (v, rot) => `<button type="button" data-vt-outland="${v}" aria-pressed="${(esc0.outland ?? '') === v}">${rot}</button>`;
  const ordem = p.ordem ?? d.config.ordemPk ?? 'nota';
  const ordemBt = (v, rot) => `<button type="button" data-vt-ordem="${v}" aria-pressed="${ordem === v}">${rot}</button>`;
  const pendente = !mesmoFiltro(esc0, ativo);
  return `<h3 class="conta-sub">Maior nota na evolução final</h3>
    <div class="vt-filtro">
      <span class="vt-rot">Ler a vitrine:</span>
      <div class="caca-ordem" role="group" aria-label="Moeda da leitura">${moedaBt('', 'Todas as moedas')}${moedaBt('gold', 'Só ouro')}${moedaBt('orb', 'Só gemas')}</div>
      <label class="vt-check"><input type="checkbox" id="vt-shiny"${esc0.soShiny ? ' checked' : ''}> Só shiny</label>
      <label class="vt-check">Nota agora a partir de <input type="text" inputmode="decimal" maxlength="5" id="vt-nota" class="vt-nota" placeholder="0" value="${esc(String(esc0.notaMin ?? '').replace('.', ','))}"></label>
      <div class="caca-ordem" role="group" aria-label="Pokémon da Outland">${outBt('', 'Com Outland')}${outBt('sem', 'Sem Outland')}${outBt('so', 'Só Outland')}</div>
    </div>
    <div class="vt-filtro">
      <span class="vt-rot">Mostrar primeiro:</span>
      <div class="caca-ordem" role="group" aria-label="Ordem da lista">${ordemBt('nota', 'Maior nota final')}${ordemBt('ouro', 'Maior ganho em ouro')}${ordemBt('gemas', 'Maior ganho em gemas')}</div>
    </div>
    <p class="caca-nota fica${pendente ? ' vt-pendente' : ''}" id="vt-aviso">${pendente ? `Filtro novo (${textoFiltro(esc0)}): aperte <b>Ler agora</b>.` : `Lendo com: ${textoFiltro(ativo)}.`}</p>
    <p class="caca-nota fica">${status} ${inteiro(p.lidos)} anúncios.${cortada}</p>
    ${blocoAlertaPk(d.config.alertaPk)}
    <div class="tab-potencial">${tabela(['Pokémon', { t: 'Nível', n: true }, { t: 'Potência', n: true }, { t: 'Nota agora', n: true }, 'Evolução final', { t: 'Nota sobe', n: true }, 'Na Mega', { t: 'Preço', n: true }, { t: 'Valor de mercado (líquido)', n: true }, { t: 'Ganho na revenda', n: true }, 'Vendedor', 'Comprar'], linhas, !d.config.ativo ? 'Ligue o monitor do mercado para o hub ler a vitrine de pokémon.' : ordem !== 'nota' && p.lidos ? `Nenhum anúncio em ${ordem === 'ouro' ? 'ouro' : 'gemas'} na lista lida.` : 'Ainda sem leitura da vitrine.')}</div>
    <p class="caca-nota">Ganho: valor de mercado (vendas de 30 dias, sem a taxa) menos o preço do anúncio.</p><p class="caca-nota">É estimativa, não garantia.</p>
    <p class="caca-nota">Nota na forma final, com os mesmos IVs. Lendário e Mítico ficam fora.</p>`;
}

// Aviso de pokémon da vitrine: ganho na revenda (ouro ou gemas) ou nota na forma final a partir do que você marcar.
function blocoAlertaPk(a = {}) {
  const v = (x) => (x == null ? '' : String(x).replace('.', ','));
  return `<div class="vt-filtro alerta-pk">
      <label class="chave vt-check"><input type="checkbox" id="alerta-pk-ligado"${a?.ligado ? ' checked' : ''}> Avisar quando aparecer</label>
      <label class="vt-check">ganho em ouro a partir de <input type="text" inputmode="numeric" id="alerta-pk-ouro" class="alerta-pk-num campo-num" value="${a?.ganhoOuro ? inteiro(a.ganhoOuro) : ''}" placeholder="—"></label>
      <label class="vt-check">ganho em gemas a partir de <input type="text" inputmode="numeric" id="alerta-pk-gemas" class="alerta-pk-num campo-num" value="${a?.ganhoGemas ? inteiro(a.ganhoGemas) : ''}" placeholder="—"></label>
      <label class="vt-check">ou nota final a partir de <input type="text" inputmode="decimal" maxlength="5" id="alerta-pk-nota" class="vt-nota" value="${v(a?.notaFinal)}" placeholder="—"></label>
      <button type="button" class="botao-pequeno" id="alerta-pk-salvar">Salvar aviso</button>
    </div>
    <p class="caca-nota fica">A compra só sai com o seu Confirmar.</p>`;
}
function lerAlertaPk() {
  const n = (id) => { const t = String($(id)?.value ?? '').trim().replace(',', '.'); return t === '' || !(Number(t) > 0) ? null : Number(t); };
  const g = (id, antes) => { const el = $(id); return !el?.value.trim() ? null : lerCampo(el, antes ?? null) || null; };
  const a = mercadoDados?.config?.alertaPk;
  return { ligado: !!$('alerta-pk-ligado')?.checked, ganhoOuro: g('alerta-pk-ouro', a?.ganhoOuro), ganhoGemas: g('alerta-pk-gemas', a?.ganhoGemas), notaFinal: n('alerta-pk-nota') };
}

async function salvarMercadoTela(mudancas = {}) {
  const d = mercadoDados;
  const observados = d.observados.map((o, i) => {
    const alvo = (m) => {
      const el = document.querySelector(`.mk-alvo[data-i="${i}"][data-moeda="${m}"]`);
      if (!el) return o[`alvo${m}`] ?? null; // aba Pokémon na tela: mantém o alvo salvo
      return el.value.trim() === '' ? null : lerCampo(el, o[`alvo${m}`] ?? null);
    };
    return { itemId: o.itemId, nome: o.nome, alvoGold: alvo('Gold'), alvoOrb: alvo('Orb') };
  });
  const config = { ativo: d.config.ativo, aCadaMin: Number($('mercado-intervalo').value), observados, ordemPk: d.config.ordemPk ?? 'nota', alertaPk: d.config.alertaPk, ...mudancas };
  desenharMercado(await window.hub.salvarMercado(typeof mudancas.observados === 'function' ? { ...config, observados: mudancas.observados(observados) } : config));
}

// ---------- compra automática (aba do Mercado): regras suas, só em ouro ----------
let caDados = null;
let caTipo = 'item'; // o que a regra nova compra: 'item' ou 'pokemon'
let caRelogio = null;
const CA_ESTADO = { procurando: 'procurando', agendada: 'compra agendada', completa: 'completa', pausada: 'pausada', desligada: 'desligada', parada: 'parada', conferir: 'sem resposta do jogo: confira lá e aperte Recomeçar' };
async function carregarCompraAuto() {
  desenharCompraAuto(await window.hub.lerCompraAuto());
  clearInterval(caRelogio);
  // Só o que muda sozinho (contadores, situação e últimas compras); o formulário não é redesenhado enquanto você digita.
  caRelogio = setInterval(async () => {
    if (!mercadoDialogo.open || mercadoAba !== 'auto') { clearInterval(caRelogio); return; }
    if ($('mercado-corpo').contains(document.activeElement) && document.activeElement.matches('input, select')) return;
    const d = await window.hub.lerCompraAuto();
    if (mercadoAba === 'auto' && $('ca-regras')) { caDados = d; trocarHTML($('ca-regras'), caRegrasHTML(d)); trocarHTML($('ca-ultimas'), caUltimasHTML(d)); caStatus(d); }
  }, 3000);
}
function caStatus(d) {
  const n = d.regras.filter((r) => ['procurando', 'agendada'].includes(r.estado)).length;
  $('mercado-status').textContent = !d.config.ativo ? 'Desligada: nada é comprado sozinho.' : n ? `Ligada: ${n} ${n === 1 ? 'regra procurando' : 'regras procurando'}.` : 'Ligada, sem regra para procurar agora.';
}
function caSituacao(r) {
  if (r.contaFora && ['procurando', 'agendada', 'parada'].includes(r.estado)) return '<span class="contagem-mini">conta fora do ar</span>';
  if (r.estado === 'agendada') return `<span class="risco-ok">compra agendada</span> <small>por ${inteiro(r.preco)}</small>`;
  if (r.estado === 'parada') return `<span class="contagem-mini">${esc(r.motivo)}</span>`;
  return `<span class="${r.estado === 'completa' ? 'risco-ok' : 'contagem-mini'}">${CA_ESTADO[r.estado]}</span>`;
}
function caRegrasHTML(d) {
  const linhas = d.regras.map((r) => `<tr><td class="hunt">${r.tipo === 'item' ? icItem(r.itemId, 22) : ''}<b>${esc(r.rotulo)}</b>${r.preso ? ' <span class="contagem-mini" title="Pedra comprada no Mercado fica presa na conta: dá para usar, mas o jogo não deixa anunciar de novo.">fica presa</span>' : ''}</td>
    <td>${esc(r.nick)}</td><td class="n">${inteiro(r.teto)}</td><td class="n">${inteiro(r.comprados)} / ${inteiro(r.qtd)}</td><td>${caSituacao(r)}</td>
    <td class="mk-acoes"><button type="button" class="botao-pequeno ca-pausar" data-id="${r.id}">${r.ligada ? 'Pausar' : 'Retomar'}</button>${r.comprados || r.estado === 'conferir' ? `<button type="button" class="botao-pequeno ca-recontar" data-id="${r.id}">Recomeçar</button>` : ''}<button type="button" class="mk-tirar ca-tirar" data-id="${r.id}" aria-label="Apagar a regra ${esc(r.rotulo)}">×</button></td></tr>`);
  return tabela(['Comprar', 'Conta', { t: 'Preço máximo', n: true }, { t: 'Comprados', n: true }, 'Situação', 'Ações'], linhas, 'Nenhuma regra ainda. Crie a primeira acima.');
}
function caUltimasHTML(d) {
  const linhas = d.historico.map((r) => `<tr><td>${new Date(r.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</td><td>${esc(r.nick)}</td><td class="hunt"><b>${esc(r.descricao)}</b></td><td class="n">${inteiro(r.valor)}</td><td>${esc(r.estadoTexto)}</td></tr>`);
  return linhas.length ? `<h3 class="conta-sub">Últimas compras das regras</h3>${tabela(['Quando', 'Conta', 'O quê', { t: 'Ouro', n: true }, 'Resultado'], linhas, '')}` : '';
}
function desenharCompraAuto(d) {
  caDados = d;
  caStatus(d);
  const ligada = !!d.config.ativo;
  const item = caTipo === 'item';
  const contas = d.contas.map((c) => `<option value="${esc(c.nick)}"${c.nick === d.principal ? ' selected' : ''}>${esc(c.nick)}</option>`).join('');
  const gastos = d.contas.filter((c) => c.gastoHoje > 0).map((c) => `${esc(c.nick)}: ${inteiro(c.gastoHoje)}`).join(' · ');
  $('mercado-corpo').innerHTML = `
    <div class="ca-topo">
      <button type="button" class="modo-leve" id="ca-ativo" aria-pressed="${ligada}"><span class="modo-leve-chave" aria-hidden="true"></span><span>${ligada ? 'Ligada' : 'Desligada'}</span></button>
      <label class="caca-campo">Ouro por dia, em cada conta <input type="text" inputmode="numeric" id="ca-dia" value="${inteiro(d.config.ouroMaxPorDia)}"></label>
      <label class="caca-campo">Nunca deixar abaixo de <input type="text" inputmode="numeric" id="ca-reserva" value="${inteiro(d.config.reservaOuro)}"></label>
      <button type="button" class="caca-fechar" id="ca-limites">Salvar limites</button>
    </div>
    <p class="conta-aviso">Com a chave ligada, o hub compra sem perguntar tudo o que couber nas suas regras. Compra no Mercado não se desfaz.</p>
    <h3 class="conta-sub">Regra nova</h3>
    <div class="ca-nova">
      <label class="caca-campo">Comprar <select id="ca-tipo"><option value="item"${item ? ' selected' : ''}>Item</option><option value="pokemon"${item ? '' : ' selected'}>Pokémon</option></select></label>
      ${item ? `<input type="search" id="ca-item" list="ca-catalogo" placeholder="Nome do item" aria-label="Nome do item" autocomplete="off"><datalist id="ca-catalogo">${d.catalogo.map((c) => `<option value="${esc(c.nome)}">`).join('')}</datalist>`
    : `<label class="chave"><input type="checkbox" id="ca-shiny"> Shiny</label><label class="chave"><input type="checkbox" id="ca-p5"> P5</label><label class="chave"><input type="checkbox" id="ca-outland"> Sem Outland</label><label class="caca-campo">Nota mínima <input type="number" min="0" max="10" step="0.1" id="ca-nota" class="ca-curto"></label>`}
      <label class="caca-campo">Preço máximo, em ouro <input type="text" inputmode="numeric" id="ca-teto"></label>
      <label class="caca-campo">Quantidade <input type="text" inputmode="numeric" id="ca-qtd" class="ca-curto" value="1"></label>
      <label class="caca-campo">Conta <select id="ca-conta">${contas}</select></label>
      <button type="button" class="botao botao-claro" id="ca-criar">Criar regra</button>
    </div>
    <h3 class="conta-sub">Suas regras</h3>
    <div id="ca-regras">${caRegrasHTML(d)}</div>
    ${gastos ? `<p class="caca-nota fica">Gasto de hoje: ${gastos}.</p>` : ''}
    <div id="ca-ultimas">${caUltimasHTML(d)}</div>
    <p class="caca-nota fica">Só ouro: gemas e diamantes, nunca.</p><p class="caca-nota">Anúncio novo fica 2 min em retenção e vai a sorteio entre os jogadores: o hub pode perder.</p><p class="caca-nota">Com mais de um filtro, o pokémon precisa ter todos. O hub nunca compra de uma conta sua.</p>`;
}
// Os limites digitados, ou null (com o aviso) se algum está vazio ou não é número. "1.000.000" vale um milhão.
function limitesDaTela() {
  const [ouroMaxPorDia, reservaOuro] = ['ca-dia', 'ca-reserva'].map((id) => window.lerInteiroDigitado($(id).value));
  if (ouroMaxPorDia != null && reservaOuro != null) return { ouroMaxPorDia, reservaOuro };
  $('mercado-status').textContent = 'Preencha os dois limites só com números, como 1.000.000.';
  $(ouroMaxPorDia == null ? 'ca-dia' : 'ca-reserva').focus();
  return null;
}
async function salvarCompraAutoTela(mudanca, aviso = null) {
  const c = caDados.config;
  const digitados = 'reservaOuro' in mudanca ? null : [$('ca-dia').value, $('ca-reserva').value]; // limites ainda não salvos ficam na tela
  desenharCompraAuto(await window.hub.salvarCompraAuto({ ...c, ...mudanca }));
  if (digitados) [$('ca-dia').value, $('ca-reserva').value] = digitados;
  if (aviso) $('mercado-status').textContent = aviso;
}
function criarRegraDaTela() {
  const falta = (texto, id) => { $('mercado-status').textContent = texto; $(id).focus(); };
  const nova = { tipo: caTipo, nick: $('ca-conta').value, teto: window.lerInteiroDigitado($('ca-teto').value), qtd: window.lerInteiroDigitado($('ca-qtd').value), ligada: true };
  if (caTipo === 'item') {
    const nome = $('ca-item').value.trim().toLowerCase();
    const it = caDados.catalogo.find((c) => c.nome.toLowerCase() === nome);
    if (!it) return falta('Escolha o item pela lista, com o nome completo.', 'ca-item');
    Object.assign(nova, { itemId: it.itemId, nome: it.nome });
  } else {
    Object.assign(nova, { shiny: $('ca-shiny').checked, p5: $('ca-p5').checked, semOutland: $('ca-outland').checked, notaMin: Number($('ca-nota').value.replace(',', '.')) || null });
    if (!nova.shiny && !nova.p5 && !nova.notaMin) return falta('Marque Shiny ou P5, ou diga a nota mínima.', 'ca-nota');
  }
  if (!(nova.teto >= 1)) return falta('Diga o preço máximo.', 'ca-teto');
  if (!(nova.qtd >= 1)) return falta('Diga a quantidade.', 'ca-qtd');
  if (caDados.config.regras.length >= 15) return falta('São no máximo 15 regras: apague uma para criar outra.', 'ca-criar');
  const limites = limitesDaTela();
  if (!limites) return undefined;
  return salvarCompraAutoTela({ ...limites, regras: [...caDados.config.regras, nova] }, caDados.config.ativo ? 'Regra criada.' : 'Regra criada. Ligue a chave para começar.');
}
$('mercado-corpo').addEventListener('change', (e) => { if (e.target.id === 'ca-tipo') { const digitados = [$('ca-dia').value, $('ca-reserva').value]; caTipo = e.target.value; desenharCompraAuto(caDados); [$('ca-dia').value, $('ca-reserva').value] = digitados; $('ca-tipo').focus(); } });
$('mercado-corpo').addEventListener('click', async (e) => {
  if (mercadoAba !== 'auto' || !caDados) return;
  if (e.target.closest('#ca-ativo')) {
    // Desligar sempre funciona; ligar vale com os limites que estão na tela.
    const limites = caDados.config.ativo ? {} : limitesDaTela();
    if (limites) { await salvarCompraAutoTela({ ativo: !caDados.config.ativo, ...limites }); $('ca-ativo').focus(); }
    return;
  }
  if (e.target.id === 'ca-limites') { const limites = limitesDaTela(); if (limites) await salvarCompraAutoTela(limites, 'Limites salvos.'); return; }
  if (e.target.id === 'ca-criar') { await criarRegraDaTela(); return; }
  const b = e.target.closest('.ca-pausar, .ca-tirar, .ca-recontar');
  if (!b) return;
  const { id } = b.dataset;
  if (b.classList.contains('ca-recontar')) { desenharCompraAuto(await window.hub.recontarCompraAuto(id)); $('mercado-status').textContent = 'Contador zerado: a regra volta a comprar.'; return; }
  const regras = b.classList.contains('ca-tirar') ? caDados.config.regras.filter((r) => r.id !== id) : caDados.config.regras.map((r) => (r.id === id ? { ...r, ligada: !r.ligada } : r));
  await salvarCompraAutoTela({ regras });
});

async function abrirMercado(aba = null) {
  if (aba) mercadoAba = aba;
  if (!mercadoDialogo.open) { window.hub.sobreposicao(true); mercadoDialogo.showModal(); }
  desenharMercado(await window.hub.lerMercado());
}
mercadoDialogo.addEventListener('close', () => window.hub.sobreposicao(false));
$('mercado-fechar').addEventListener('click', () => mercadoDialogo.close());
$('mercado-abas').addEventListener('click', (e) => {
  const b = e.target.closest('[data-mk-aba]');
  if (!b || !mercadoDados) return;
  mercadoAba = b.dataset.mkAba;
  desenharMercado(mercadoDados);
  $('mercado-corpo').scrollTop = 0;
});
$('mercado-ativo').addEventListener('click', () => salvarMercadoTela({ ativo: !mercadoDados.config.ativo }));
$('mercado-intervalo').addEventListener('change', () => salvarMercadoTela());
$('mercado-ler').addEventListener('click', async () => {
  if (mercadoAba === 'pokemon') {
    const f = filtroVitrine ?? { ...FILTRO_VT, ...mercadoDados?.potencial?.filtro };
    const r = await window.hub.lerVitrine(f);
    filtroVitrine = null;
    $('mercado-status').textContent = r.ok ? `Lendo a vitrine de pokémon (${textoFiltro(r.filtro)})…` : `Não deu para ler agora: ${r.motivo}`;
    if (mercadoDialogo.open) desenharMercado(await window.hub.lerMercado());
    if (r.ok) $('mercado-status').textContent = `Lendo a vitrine de pokémon (${textoFiltro(r.filtro)})… a lista se atualiza enquanto lê.`;
    return;
  }
  const r = await window.hub.atualizarMercado();
  $('mercado-status').textContent = r.ok ? 'Lendo os preços…' : `Não deu para ler agora: ${r.motivo}`;
  if (r.ok) setTimeout(async () => { if (mercadoDialogo.open) desenharMercado(await window.hub.lerMercado()); }, 3000);
});
function escolherFiltroVitrine(mudanca) {
  const ativo = { ...FILTRO_VT, ...mercadoDados?.potencial?.filtro };
  filtroVitrine = { ...(filtroVitrine ?? ativo), ...mudanca };
  const pendente = !mesmoFiltro(filtroVitrine, ativo);
  for (const b of document.querySelectorAll('[data-vt-moeda]')) b.setAttribute('aria-pressed', String(b.dataset.vtMoeda === filtroVitrine.moeda));
  for (const b of document.querySelectorAll('[data-vt-outland]')) b.setAttribute('aria-pressed', String(b.dataset.vtOutland === (filtroVitrine.outland ?? '')));
  const aviso = $('vt-aviso');
  if (aviso) {
    aviso.classList.toggle('vt-pendente', pendente);
    aviso.innerHTML = pendente ? `Filtro novo (${esc(textoFiltro(filtroVitrine))}): aperte <b>Ler agora</b>.` : `Lendo com: ${esc(textoFiltro(ativo))}.`;
  }
}
$('mercado-corpo').addEventListener('change', (e) => {
  if (e.target.id === 'vt-shiny') escolherFiltroVitrine({ soShiny: e.target.checked });
});
$('mercado-corpo').addEventListener('input', (e) => {
  if (e.target.id === 'vt-nota') { const v = e.target.value.trim().replace(',', '.'); escolherFiltroVitrine({ notaMin: v === '' || !(Number(v) > 0) ? '' : String(Math.min(10, Number(v))) }); }
});
$('mercado-corpo').addEventListener('click', (e) => {
  const vtMoeda = e.target.closest('[data-vt-moeda]');
  if (vtMoeda) return escolherFiltroVitrine({ moeda: vtMoeda.dataset.vtMoeda });
  const vtOut = e.target.closest('[data-vt-outland]');
  if (vtOut) return escolherFiltroVitrine({ outland: vtOut.dataset.vtOutland });
  const vtOrdem = e.target.closest('[data-vt-ordem]');
  if (vtOrdem) return vtOrdem.dataset.vtOrdem === (mercadoDados?.config?.ordemPk ?? 'nota') ? undefined : salvarMercadoTela({ ordemPk: vtOrdem.dataset.vtOrdem });
  const comprarItem = e.target.closest('.mk-comprar');
  if (comprarItem) return abrirCompra({ tipo: 'lote', itemId: Number(comprarItem.dataset.item), nome: comprarItem.dataset.nome, moeda: comprarItem.dataset.moeda === 'orb' ? 'orb' : 'gold', preso: comprarItem.dataset.preso === '1' });
  const comprarPk = e.target.closest('.mk-comprar-pk');
  if (comprarPk) {
    const x = (mercadoDados?.potencial?.melhores ?? []).find((a) => String(a.id) === comprarPk.dataset.anuncio);
    return x ? abrirCompra({ tipo: 'anuncio', anuncio: x }) : undefined;
  }
  const tirar = e.target.closest('.mk-tirar');
  if (tirar) return salvarMercadoTela({ observados: (lista) => lista.filter((_, i) => i !== Number(tirar.dataset.i)) });
  if (e.target.id === 'mk-salvar') { const mal = [...document.querySelectorAll('.mk-alvo')].some(ilegivel); return salvarMercadoTela().then(() => { if (mal) $('mercado-status').textContent = NUMERO_ILEGIVEL; }); }
  if (e.target.id === 'alerta-pk-salvar') { const mal = ilegivel($('alerta-pk-ouro')) || ilegivel($('alerta-pk-gemas')); const a = lerAlertaPk(); return salvarMercadoTela({ alertaPk: a }).then(() => { $('mercado-status').textContent = mal ? NUMERO_ILEGIVEL : a.ligado ? 'Aviso de pokémon salvo e ligado.' : 'Aviso de pokémon salvo (desligado).'; }); }
  if (e.target.id === 'mk-adicionar') {
    const nome = $('mk-busca').value.trim().toLowerCase();
    const item = mercadoDados.catalogo.find((c) => c.nome.toLowerCase() === nome) ?? mercadoDados.catalogo.find((c) => c.nome.toLowerCase().includes(nome));
    if (!nome || !item) { $('mercado-status').textContent = 'Não achei esse item no catálogo do jogo.'; return; }
    salvarMercadoTela({ observados: (lista) => [...lista, { itemId: item.itemId, nome: item.nome, alvoGold: null, alvoOrb: null }] });
  }
});

$('bonus').addEventListener('click', (e) => { const b = e.target.closest('.relogio'); if (b) abrirConta('relogios'); });

$('abrir-conta').addEventListener('click', () => abrirConta('conta'));

// ---------- planejador de nível (aba Conta) ----------
let planoIniciado = false;
let planoTimer = null;
const quandoChega = (ms) => new Date(ms).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
function textoDoPlano(r) {
  if (!r) return '';
  if (r.erro) return r.erro;
  if (r.xpFalta === 0) return 'já chegou nesse nível';
  if (r.horas == null) return `faltam ${inteiro(r.xpFalta)} XP · medindo o ritmo`;
  const fins = r.trechos?.length && Math.abs(r.horas - r.horasRitmoAtual) > 0.01
    ? ' · já conta o fim dos bônus' : '';
  return `faltam ${inteiro(r.xpFalta)} XP · ~${duracao(r.horas)}, ${quandoChega(r.chegaEm)}${fins}`;
}
// O mesmo cálculo de src/planejador.js (horasComBoost): os bônus de XP do jogo multiplicam entre si.
const horasComBoost = (h, pct) => (h > 0 && pct > 0 ? h / (1 + pct / 100) : null);
// Quanto um boost de XP encurtaria a subida (a Loja não tem mais limite diário de boosts). Só conta: o hub não compra.
function textoDoBoost(r) {
  const pct = Number($('plano-boost').value);
  if (!(pct > 0)) return 'digite o tamanho do boost';
  const um = (p, nome) => {
    if (!p || p.horas == null || p.xpFalta === 0) return null;
    const h = horasComBoost(p.horas, pct);
    return h == null ? null : `${nome} ~${duracao(h)} (em vez de ~${duracao(p.horas)})`;
  };
  const t = [um(r.treinador, 'treinador'), um(r.pokemon, 'pokémon')].filter(Boolean);
  return t.length ? [...t, ...(r.fonte === 'abates' ? [] : ['aproximado: sem o ritmo por abates'])] : ['medindo o ritmo'];
}
async function calcularPlano() {
  if (!contaDialogo.open || contaAba !== 'conta' || !contaAtual) return;
  const alvos = { alvoTreinador: Number($('plano-treinador').value) || null, alvoPokemon: Number($('plano-pokemon').value) || null, alvoOuro: window.lerInteiroDigitado($('plano-ouro').value) || null };
  const r = await window.hub.planejar(contaAtual, alvos);
  if (!r?.ok) { $('plano-r-treinador').textContent = r?.erro ?? ''; $('plano-r-pokemon').textContent = ''; return; }
  porTexto($('plano-r-treinador'), textoDoPlano(r.treinador));
  porTexto($('plano-r-pokemon'), r.pokemon ? textoDoPlano(r.pokemon) : 'nenhum pokémon ativo');
  porTexto($('plano-nome-pokemon'), r.nomePokemon ?? 'Pokémon');
  desenharEquipeDoPlano(r.equipe);
  porTexto($('plano-r-ouro'), textoDaMetaDeOuro(r.ouro));
  const boost = textoDoBoost(r);
  const linhaBoost = [boost].flat().join(' · ');
  if ($('plano-r-boost').dataset.texto !== linhaBoost) {
    $('plano-r-boost').dataset.texto = linhaBoost;
    $('plano-r-boost').replaceChildren(...(Array.isArray(boost) ? boost : [boost]).flatMap((x, i) => (i ? [' · ', Object.assign(document.createElement('span'), { textContent: x })] : [Object.assign(document.createElement('span'), { textContent: x })])));
  }
  porTexto($('plano-nota'), r.fonte === 'abates'
    ? 'Ritmo: os abates por hora desta sessão, com os bônus de agora. Já desconta os bônus que acabam.'
    : r.fonte === 'medido' ? 'Ritmo: XP por hora medido nesta abertura do hub.' : 'Sem ritmo medido ainda.');
}
// Meta de ouro: quanto falta e quando chega no lucro por hora de agora (ouro da caça menos poções, revives e bolas).
function textoDaMetaDeOuro(o) {
  if (!o) return '';
  if (o.falta == null) return `agora: ${inteiro(o.agora)} de ouro`;
  if (o.falta === 0) return `já tem: ${inteiro(o.agora)} de ouro`;
  if (o.horas == null) return `faltam ${inteiro(o.falta)} de ouro · ${o.motivo ?? 'sem ritmo medido'}`;
  const quando = new Date(o.chegaEm).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return `faltam ${inteiro(o.falta)} de ouro · ~${duracao(o.horas)} (${quando}), com lucro de ${inteiro(o.lucroH)}/h`;
}
function desenharEquipeDoPlano(equipe) {
  const lista = Array.isArray(equipe) ? equipe : [];
  $('plano-equipe').hidden = !lista.length;
  if (!lista.length) return;
  trocarHTML($('plano-equipe-lista'), lista.map((m) => {
    const fatia = m.naCasa ? 'na casa' : `${Math.round(m.fatia * 100)}%${m.item ? ' com o Exp. Share' : ''}`;
    const quando = m.naCasa ? 'leva a fatia da casa'
      : m.plano ? (m.plano.horas == null ? 'medindo o ritmo' : `+${inteiro(m.xpH)} XP/h · nível ${inteiro(m.nivel + 1)} em ~${duracao(m.plano.horas)}`)
      : 'medindo o ritmo';
    return `<li>${icPk([...(m.looktypes ?? []), ltDoNome(m.nome)], 28)}<span class="plano-equipe-nome">${esc(m.nome)} <small>nível ${inteiro(m.nivel)}</small></span><span class="plano-equipe-fatia${m.naCasa ? ' casa' : ''}">${esc(fatia)}</span><span class="plano-equipe-quando">${esc(quando)}</span></li>`;
  }).join(''));
  pintarIcones($('plano-equipe-lista'));
}
function desenharPlano(painel) {
  if (!planoIniciado && painel) {
    // Primeira vez: sugere o próximo nível redondo de 10 (você muda à vontade).
    const sugestao = (n) => (n ? Math.ceil((n + 1) / 10) * 10 : '');
    if (document.activeElement !== $('plano-treinador')) $('plano-treinador').value = sugestao(painel.treinador?.nivel);
    if (document.activeElement !== $('plano-pokemon')) $('plano-pokemon').value = sugestao(painel.pokemon?.nivel);
    planoIniciado = true;
  }
  calcularPlano();
}
for (const id of ['plano-treinador', 'plano-pokemon', 'plano-ouro', 'plano-boost']) {
  $(id).addEventListener('input', () => { clearTimeout(planoTimer); planoTimer = setTimeout(calcularPlano, 300); });
}

// ---------- avisos e bandeja ----------
const prefsDialogo = $('prefs');
let prefsAtuais = null;
const TIPOS_AVISO_TELA = [
  ['conta', 'Conta caiu ou foi bloqueada'],
  ['lives', 'Lugar de live sem live oficial livre, ou Twitch/Kick desconectada'],
  ['estoque', 'Poções ou pokébolas acabando'],
  ['mercado', 'Item observado no mercado abaixo do seu alvo'],
  ['chocadeira', 'Ovo pronto ou chocadeira com vaga'],
  ['evento', 'Evento acabando (15 min antes)'],
  ['bonus', 'Bônus de live pronto para resgatar'],
  ['reabastecer', 'Reabastecer desligou uma regra depois de falhas'],
];
// Tema: PokeIdle (padrão), PokeIdle escuro ou o clássico petróleo.
function aplicarTema(tema) {
  const t = ['atual', 'pokeidle', 'pokeidle-escuro', 'campeonato', 'mistica', 'pokebola', 'rotom-neon', 'selva', 'savana'].includes(tema) ? tema : 'pokeidle';
  document.documentElement.dataset.tema = t;
  // O Clássico também usa a moldura dos temas (só com as cores de sempre): o CSS do tema fica sempre ligado.
  document.querySelectorAll('#prefs-tema [data-tema]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tema === t)));
}
window.hub.lerPrefs().then((p) => aplicarTema(p?.tema)).catch(() => {});

function desenharPrefs() {
  const p = prefsAtuais;
  aplicarTema(p.tema);
  $('prefs-idioma').value = window.I18N?.idioma ?? 'pt';
  $('prefs-venda-npc').checked = p.vendaNpc?.ligado === true;
  $('prefs-venda-nota').value = String(p.vendaNpc?.notaLimite ?? 3.5).replace('.', ',');
  $('prefs-avisos').checked = p.avisos.ligado;
  $('prefs-na-tela').checked = p.avisos.mesmoNaTela;
  $('prefs-volta-hunt').checked = p.voltaHunt?.ligado !== false;
  $('prefs-chocadeira').checked = p.chocadeira?.ligado !== false;
  $('prefs-passe').checked = p.passe?.ligado === true;
  $('prefs-compras-gemas').checked = p.compras?.gemas === true;
  $('prefs-icones-reserva').checked = p.icones?.reserva !== false;
  $('prefs-bandeja').checked = p.bandeja.fecharParaBandeja;
  $('prefs-windows').checked = p.abrirComWindowsReal ?? p.bandeja.abrirComWindows;
  const discord = p.avisos.discord ?? { ligado: false, tipos: {} };
  const celular = !!discord.ligado || !!p.avisos.telegram?.ligado;
  $('prefs-tipos').dataset.discord = String(celular);
  $('prefs-tipos').innerHTML = (celular ? '<div class="prefs-tipo prefs-tipo-cabeca"><span>Aviso</span><span>Celular</span></div>' : '') + (p.tipos ?? TIPOS_AVISO_TELA).map(([t, nome]) =>
    `<div class="prefs-tipo"><label class="chave prefs-linha"><input type="checkbox" data-tipo="${t}"${p.avisos.tipos[t] !== false ? ' checked' : ''}${p.avisos.ligado ? '' : ' disabled'}> ${esc(nome)}</label>` +
    `<label class="prefs-discord-tipo" title="Mandar também para o celular (Discord e Telegram)"><input type="checkbox" data-discord="${t}" aria-label="Celular: ${esc(nome)}"${discord.tipos?.[t] ? ' checked' : ''}${p.avisos.ligado ? '' : ' disabled'}></label></div>`).join('');
  $('prefs-venda-moeda').value = p.avisos.vendaMoeda ?? 'ambas';
  $('prefs-discord').checked = !!discord.ligado;
  $('prefs-discord-status').textContent = p.discordSalvo ? `Salvo: ${p.discordSalvo}.` : 'Nenhum webhook salvo.';
  $('prefs-discord-apagar').disabled = !p.discordSalvo;
  $('prefs-discord-testar').disabled = !p.discordSalvo;
  $('prefs-telegram').checked = !!p.avisos.telegram?.ligado;
  const tg = p.telegramSalvo;
  $('prefs-telegram-status').textContent = tg ? `Salvo: ${tg.bot}${tg.chat ? ', com o chat.' : '. Falta o chat: mande uma mensagem para o bot e aperte Descobrir o chat.'}` : 'Nenhum bot salvo.';
  $('prefs-telegram-apagar').disabled = !tg;
  $('prefs-telegram-descobrir').disabled = !tg;
  $('prefs-telegram-testar').disabled = !tg?.chat;
  const fps = p.leveza?.fps ?? 0;
  document.querySelectorAll('#prefs-fps [data-fps]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.fps) === fps)));
  document.querySelectorAll('#prefs-modo-jogo [data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === (p.economia?.jogo ?? 'ultra'))));
  $('prefs-zoom').value = String(p.jogo?.zoom ?? 100);
  $('prefs-eco-servidor').checked = p.economia?.servidor !== false;
  $('prefs-recarga').value = String(p.leveza?.recarregarLivesH ?? 0);
  desenharPrefsNovas(p);
  desenharNavPrefs();
}
async function salvarPrefsTela() {
  const tipos = {};
  document.querySelectorAll('#prefs-tipos input[data-tipo]').forEach((i) => { tipos[i.dataset.tipo] = i.checked; });
  const discordTipos = { ...(prefsAtuais?.avisos?.discord?.tipos ?? {}) };
  document.querySelectorAll('#prefs-tipos input[data-discord]').forEach((i) => { discordTipos[i.dataset.discord] = i.checked; });
  const fps = Number(document.querySelector('#prefs-fps [aria-pressed="true"]')?.dataset.fps ?? 0);
  prefsAtuais = await window.hub.salvarPrefs({
    avisos: { ligado: $('prefs-avisos').checked, mesmoNaTela: $('prefs-na-tela').checked, tipos, vendaMoeda: $('prefs-venda-moeda').value, discord: { ligado: $('prefs-discord').checked, tipos: discordTipos }, telegram: { ligado: $('prefs-telegram').checked } },
    jogo: { zoom: Number($('prefs-zoom').value) || 100 },
    leveza: { fps, recarregarLivesH: Number($('prefs-recarga').value) || 0 },
    voltaHunt: { ligado: $('prefs-volta-hunt').checked },
    chocadeira: { ligado: $('prefs-chocadeira').checked },
    passe: { ligado: $('prefs-passe').checked },
    compras: { gemas: $('prefs-compras-gemas').checked },
    icones: { reserva: $('prefs-icones-reserva').checked },
    vendaNpc: { ligado: $('prefs-venda-npc').checked, notaLimite: Number(String($('prefs-venda-nota').value).replace(',', '.')) || 3.5 },
    tema: document.documentElement.dataset.tema || 'pokeidle',
    idioma: $('prefs-idioma').value,
    bandeja: { fecharParaBandeja: $('prefs-bandeja').checked, abrirComWindows: $('prefs-windows').checked },
    ...lerPrefsNovas(),
  });
  $('prefs-status').textContent = 'Salvo.';
  if (jogosAbertos().length && zoomPadrao !== prefsAtuais?.jogo?.zoom) mostrarZoom();
  if (prefsAtuais?.icones?.reserva === false && reservasUsadas.size) esquecerReservas();
  else if (prefsAtuais?.icones?.reserva !== false && semDesenho.size) { for (const lt of semDesenho) retratos.delete(lt); semDesenho.clear(); repintarBolas(); }
  desenharPrefs();
}
// Reserva desligada: tira os sprites do PokeAPI da tela (voltam a pokébola ou o ícone do jogo).
function esquecerReservas() {
  for (const lt of reservasUsadas) { retratos.delete(lt); retratosProntos.delete(lt); }
  reservasUsadas.clear();
  document.querySelectorAll('.ic-pk.ic-pk-reserva').forEach((el) => { el.classList.remove('ic-pk-reserva', 'ic-pk-retrato'); delete el.dataset.pintado; });
  pintarIcones(document.body);
}
async function abrirPrefs() {
  prefsAtuais = await window.hub.lerPrefs();
  $('prefs-status').textContent = '';
  desenharPrefs();
  if (!prefsDialogo.open) { window.hub.sobreposicao(true); prefsDialogo.showModal(); }
}
prefsDialogo.addEventListener('change', async (e) => {
  if (e.target.id === 'prefs-idioma') window.I18N?.mudar(e.target.value);
  // Lives: o "mesmo canal" é guardado junto das lives (não nas preferências).
  if (e.target.id === 'prefs-lives-mesmo') {
    const sim = await window.hub.mesmoCanalNasLives(e.target.checked);
    if (dados) dados.livesMesmoCanal = sim;
    $('prefs-status').textContent = 'Salvo.';
    desenharNavPrefs();
    return;
  }
  if (e.target.matches('input[type="checkbox"], #prefs-venda-nota, #prefs-idioma, #prefs-venda-moeda, #prefs-recarga, #prefs-zoom')) salvarPrefsTela();
});
$('prefs-modo-jogo').addEventListener('click', (e) => {
  const b = e.target.closest('[data-modo]');
  if (!b) return;
  document.querySelectorAll('#prefs-modo-jogo [data-modo]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  salvarPrefsTela();
});
$('prefs-fps').addEventListener('click', (e) => {
  const b = e.target.closest('[data-fps]');
  if (!b) return;
  document.querySelectorAll('#prefs-fps [data-fps]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  salvarPrefsTela();
});
// Discord: o endereço vai direto para o cofre; a tela só fica sabendo que há um salvo.
$('prefs-discord-salvar').addEventListener('click', async () => {
  const campo = $('prefs-discord-url');
  const r = await window.hub.salvarDiscord(campo.value);
  campo.value = '';
  if (!r?.ok) { $('prefs-discord-status').textContent = r?.erro ?? 'Não deu para salvar.'; return; }
  prefsAtuais = { ...prefsAtuais, discordSalvo: r.salvo };
  if (!$('prefs-discord').checked) { $('prefs-discord').checked = true; await salvarPrefsTela(); } else desenharPrefs();
  $('prefs-discord-status').textContent = `Salvo: ${r.salvo}. Aperte Testar.`;
});
$('prefs-discord-testar').addEventListener('click', async () => {
  $('prefs-discord-status').textContent = 'Enviando…';
  const r = await window.hub.testarDiscord();
  $('prefs-discord-status').textContent = r?.ok ? 'Mensagem de teste enviada: confira o canal no Discord.' : (r?.erro ?? 'Não deu para enviar.');
});
$('prefs-telegram-salvar').addEventListener('click', async () => {
  const campo = $('prefs-telegram-token');
  const r = await window.hub.salvarTelegram(campo.value);
  campo.value = '';
  if (!r?.ok) { $('prefs-telegram-status').textContent = r?.erro ?? 'Não deu para salvar.'; return; }
  prefsAtuais = { ...prefsAtuais, telegramSalvo: r.salvo };
  desenharPrefs();
  $('prefs-telegram-status').textContent = `Salvo: ${r.salvo.bot}. Agora mande uma mensagem para o bot no Telegram e aperte Descobrir o chat.`;
});
$('prefs-telegram-descobrir').addEventListener('click', async () => {
  $('prefs-telegram-status').textContent = 'Procurando a sua mensagem…';
  const r = await window.hub.descobrirTelegram();
  if (!r?.ok) { $('prefs-telegram-status').textContent = r?.erro ?? 'Não deu para achar o chat.'; return; }
  prefsAtuais = { ...prefsAtuais, telegramSalvo: r.salvo };
  if (!$('prefs-telegram').checked) { $('prefs-telegram').checked = true; await salvarPrefsTela(); } else desenharPrefs();
  $('prefs-telegram-status').textContent = `Chat encontrado${r.nome ? ` (${r.nome})` : ''}. Aperte Testar.`;
});
$('prefs-telegram-testar').addEventListener('click', async () => {
  $('prefs-telegram-status').textContent = 'Enviando…';
  const r = await window.hub.testarTelegram();
  $('prefs-telegram-status').textContent = r?.ok ? 'Mensagem de teste enviada: confira o Telegram.' : (r?.erro ?? 'Não deu para enviar.');
});
$('prefs-telegram-apagar').addEventListener('click', async () => {
  await window.hub.apagarTelegram();
  prefsAtuais = { ...prefsAtuais, telegramSalvo: null };
  desenharPrefs();
});
$('prefs-discord-apagar').addEventListener('click', async () => {
  await window.hub.apagarDiscord();
  prefsAtuais = { ...prefsAtuais, discordSalvo: null };
  desenharPrefs();
});
$('prefs-tema').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tema]');
  if (!b) return;
  aplicarTema(b.dataset.tema);
  salvarPrefsTela();
});
prefsDialogo.addEventListener('close', () => window.hub.sobreposicao(false));
$('prefs-fechar').addEventListener('click', () => prefsDialogo.close());
$('prefs-testar').addEventListener('click', async () => {
  const como = await window.hub.testarAviso();
  $('prefs-status').textContent = como === 'windows'
    ? 'Aviso enviado. Não apareceu? Veja Configurações > Sistema > Notificações.'
    : 'Aviso enviado como balão do ícone perto do relógio.';
});

// Clique num aviso do Windows: abre a parte do hub que ele fala.
window.hub.aoAbrir((alvo) => { if (typeof alvo === 'string') abrirAlvo(alvo); });

// Remover do hub: o primeiro clique pede confirmação, o segundo remove.
$('conta-corpo').addEventListener('click', async (e) => {
  const b = e.target.closest('#remover-conta');
  if (!b) return;
  const nick = contaAtual;
  if (b.dataset.confirmar !== '1') {
    b.dataset.confirmar = '1';
    b.textContent = `Confirmar: remover ${nick}`;
    setTimeout(() => { if (b.isConnected && b.dataset.confirmar === '1') { b.dataset.confirmar = ''; b.textContent = `Remover ${nick} do hub`; } }, 6000);
    return;
  }
  b.disabled = true;
  const r = await window.hub.removerConta(nick);
  if (!r?.ok) {
    b.disabled = false; b.dataset.confirmar = ''; b.textContent = `Remover ${nick} do hub`;
    const st = $('remover-status');
    if (st) st.textContent = r?.motivo ?? 'Não deu para remover.';
    return;
  }
  contaDialogo.close();
  contaAtual = null;
});

// Tornar principal (aba Conta de uma conta que não é a principal).
$('conta-corpo').addEventListener('click', async (e) => {
  if (e.target.id !== 'tornar-principal') return;
  e.target.disabled = true;
  await window.hub.tornarPrincipal(contaAtual);
  desenharContaDialogo();
});

// ---------- janelas novas: Atividade, Pontos das lives, Objetivos, Voto, Monitor ----------
// A política de segurança da página não deixa style="" no HTML montado: posições e larguras vão pelo CSSOM.
function aplicarMedidas(raiz) {
  raiz.querySelectorAll('[data-esquerda]').forEach((el) => { el.style.left = `${el.dataset.esquerda}%`; });
  raiz.querySelectorAll('[data-largura]').forEach((el) => { el.style.width = `${el.dataset.largura}%`; });
}
function abrirDialogo(d) {
  if (!d.open) { window.hub.sobreposicao(true); d.showModal(); }
}
for (const id of ['atividade', 'pontos', 'objetivos', 'voto', 'monitor', 'passe', 'novidades', 'problema', 'online']) {
  const d = $(id);
  d.addEventListener('close', () => { window.hub.sobreposicao(!!document.querySelector('dialog[open]')); });
  $(`${id}-fechar`).addEventListener('click', () => d.close());
}
const quandoFoi = (t) => {
  const d = new Date(t);
  const hoje = new Date();
  const mesmoDia = d.toDateString() === hoje.toDateString();
  return mesmoDia ? hora(t) : `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hora(t)}`;
};

// Atividade
async function abrirAtividade(soDaConta = null) {
  const r = await window.hub.atividade(soDaConta);
  const lista = soDaConta ? (r?.lista ?? []).filter((a) => a.nick === soDaConta) : (r?.lista ?? []);
  $('atividade-filtro').hidden = !soDaConta;
  if (soDaConta) $('atividade-filtro-nick').textContent = soDaConta;
  $('atividade-lista').innerHTML = lista.map((a) => `<li><button type="button" class="atividade-item" data-tipo="${esc(a.tipo)}"${a.alvo ? ` data-alvo="${esc(a.alvo)}"` : ''}>
    <span class="atividade-hora">${esc(quandoFoi(a.em))}</span><b>${esc(a.titulo)}</b>${a.texto ? `<small>${esc(a.texto)}</small>` : ''}</button></li>`).join('')
    || (soDaConta ? '<li class="lista-vazia">Nenhum aviso desta conta na lista.</li>' : '<li class="lista-vazia">Nenhum aviso ainda.</li>');
  $('atividade-limpar').disabled = !(r?.lista ?? []).length;
  abrirDialogo($('atividade'));
}
$('atividade-lista').addEventListener('click', (e) => {
  const b = e.target.closest('[data-alvo]');
  if (!b) return;
  $('atividade').close();
  abrirAlvo(b.dataset.alvo);
});
$('atividade-limpar').addEventListener('click', async () => { await window.hub.limparAtividade(); abrirAtividade(); });
$('atividade-todas').addEventListener('click', () => abrirAtividade());

// Pontos das lives
let pontosDias = 30;
let pontosPlataforma = 'todas';
function graficoDePontos(dias) {
  const max = Math.max(1, ...dias.map((d) => d.pts));
  const w = 100 / dias.length;
  const barras = dias.map((d, i) => {
    const h = (d.pts / max) * 100;
    const dia = d.dia.slice(8, 10) + '/' + d.dia.slice(5, 7);
    return `<rect x="${(i * w + w * 0.12).toFixed(2)}" y="${(100 - h).toFixed(2)}" width="${(w * 0.76).toFixed(2)}" height="${Math.max(h, d.pts ? 0.8 : 0).toFixed(2)}" rx="0.6"><title>${dia}: ${inteiro(d.pts)} pontos</title></rect>`;
  }).join('');
  const marcas = [0, Math.floor((dias.length - 1) / 2), dias.length - 1].map((i) => `<span data-esquerda="${((i + 0.5) * w).toFixed(2)}">${dias[i].dia.slice(8, 10)}/${dias[i].dia.slice(5, 7)}</span>`).join('');
  return `<div class="pontos-grafico"><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Pontos por dia">${barras}</svg><div class="pontos-eixo">${marcas}</div></div>`;
}
async function desenharPontos() {
  const r = await window.hub.pontosDasLives(pontosDias, pontosPlataforma);
  document.querySelectorAll('#pontos-dias [data-dias]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.dias) === pontosDias)));
  document.querySelectorAll('#pontos-plataforma [data-plataforma]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.plataforma === pontosPlataforma)));
  if (!r || !r.diasComPontos) {
    trocarHTML($('pontos-corpo'), `<p class="lista-vazia">Nenhum ponto neste período.</p>`);
    return;
  }
  const melhor = r.melhor ? `${r.melhor.dia.slice(8, 10)}/${r.melhor.dia.slice(5, 7)}` : '—';
  trocarHTML($('pontos-corpo'), `
    <dl class="caca-resumo pontos-resumo">
      <div><dt>Total em ${pontosDias} dias</dt><dd>${inteiro(r.total)}</dd><dd class="dl-nota"><small>${inteiro(r.diasComPontos)} dias com pontos</small></dd></div>
      <div><dt>Média por dia</dt><dd>${inteiro(r.media)}</dd><dd class="dl-nota"><small>nos dias com pontos</small></dd></div>
      <div><dt>Melhor dia</dt><dd>${inteiro(r.melhor?.pts)}</dd><dd class="dl-nota"><small>${melhor}</small></dd></div>
    </dl>
    ${graficoDePontos(r.dias)}
    <h3 class="conta-sub">Por canal</h3>
    <table class="tabela pontos-canais"><thead><tr><th>Canal</th><th>Plataforma</th><th class="n">Pontos</th><th class="n">Baús</th><th class="n">Saldo</th><th>Meta</th></tr></thead>
    <tbody>${r.porCanal.map((c) => `<tr><td>${esc(c.nome)}</td><td>${c.plataforma === 'twitch' ? 'Twitch' : 'Kick'}</td><td class="n">${inteiro(c.pts)}</td><td class="n">${c.plataforma === 'twitch' ? inteiro(c.baus) : '—'}</td><td class="n">${c.saldo != null ? inteiro(c.saldo) : '—'}</td><td class="meta-celula">${celulaDaMeta(c)}</td></tr>`).join('')}</tbody></table>
    <p class="caca-nota">Só as lives abertas pelo hub. Resgates não descontam.</p>
    <p class="caca-nota">Meta: quanto quer juntar no canal. Os dias usam o ritmo do período.</p>`);
  // A largura da barra vai pelo CSSOM (a política de segurança da janela não deixa style= no HTML).
  for (const i of $('pontos-corpo').querySelectorAll('.meta-barra i[data-pct]')) i.style.width = `${i.dataset.pct}%`;
  aplicarMedidas($('pontos-corpo'));
}
// Meta de pontos do canal: quanto falta e em quantos dias, no ritmo médio do canal no período.
function celulaDaMeta(c) {
  const m = c.meta;
  const input = `<input type="text" inputmode="numeric" class="campo-num" data-canal="${esc(c.canal)}" value="${m?.meta ? inteiro(m.meta) : ''}" placeholder="definir" aria-label="Meta de pontos em ${esc(c.nome)}">`;
  if (!m) return input;
  if (m.saldo == null) return `${input}<small>sem saldo lido ainda</small>`;
  const barra = `<span class="meta-barra" aria-hidden="true"><i data-pct="${Math.round((m.pct ?? 0) * 100)}"></i></span>`;
  if (m.falta === 0) return `${input}${barra}<small>meta alcançada</small>`;
  return `${input}${barra}<small>faltam ${inteiro(m.falta)}${m.dias != null ? ` · ~${m.dias < 1 ? 'menos de 1 dia' : `${inteiro(Math.ceil(m.dias))} ${Math.ceil(m.dias) === 1 ? 'dia' : 'dias'}`}` : ''}</small>`;
}
$('pontos-corpo').addEventListener('change', async (ev) => {
  const i = ev.target.closest('input[data-canal]');
  if (!i) return;
  const mal = ilegivel(i);
  const meta = window.lerInteiroDigitado(i.value);
  if (meta != null || i.value.trim() === '') await window.hub.metaDoCanal(i.dataset.canal, meta);
  await desenharPontos();
  const campo = $('pontos-corpo').querySelector(`input[data-canal="${CSS.escape(i.dataset.canal)}"]`);
  campo?.focus();
  if (mal && campo) campo.closest('td')?.append(Object.assign(document.createElement('small'), { textContent: 'Só números, como 20.000.' }));
});
async function abrirPontos() { await desenharPontos(); abrirDialogo($('pontos')); }
$('pontos-dias').addEventListener('click', (e) => { const b = e.target.closest('[data-dias]'); if (!b) return; pontosDias = Number(b.dataset.dias); desenharPontos(); });
$('pontos-plataforma').addEventListener('click', (e) => { const b = e.target.closest('[data-plataforma]'); if (!b) return; pontosPlataforma = b.dataset.plataforma; desenharPontos(); });

// Objetivos
let objetivosDados = null;
let objetivosEditando = false;
let objetivosRascunho = [];
const novoIdObjetivo = () => `o${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
function desenharObjetivos() {
  const d = objetivosDados;
  $('objetivos-editar').textContent = objetivosEditando ? 'Pronto' : 'Editar a lista';
  $('objetivos-editar').setAttribute('aria-pressed', String(objetivosEditando));
  if (objetivosEditando) {
    const opcoes = (v) => Object.entries(d.viradas).map(([k, nome]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(nome)}</option>`).join('');
    const usadas = new Set(objetivosRascunho.map((i) => i.texto.toLowerCase()));
    trocarHTML($('objetivos-corpo'), `
      <ol class="objetivos-edicao">${objetivosRascunho.map((i, n) => `<li data-i="${n}">
        <input type="text" maxlength="80" value="${esc(i.texto)}" data-campo="texto" aria-label="Objetivo ${n + 1}">
        <select data-campo="zera" aria-label="Quando zera">${opcoes(i.zera)}</select>
        <button type="button" class="botao-pequeno" data-remover="${n}" aria-label="Tirar este objetivo">Tirar</button></li>`).join('')}</ol>
      <div class="objetivos-acoes">
        <button type="button" class="botao-pequeno" id="objetivo-novo">+ Objetivo</button>
        ${d.sugestoes.filter((x) => !usadas.has(x.texto.toLowerCase())).map((x) => `<button type="button" class="botao-pequeno sugestao" data-sugestao="${esc(x.texto)}" data-zera="${x.zera}">+ ${esc(x.texto)}</button>`).join('')}
      </div>
      <p class="caca-nota">Até 30 objetivos, para todas as contas. O hub avisa uma hora antes de zerar, se faltar algum.</p>`);
    return;
  }
  if (!d.quadro.length) {
    trocarHTML($('objetivos-corpo'), '<p class="lista-vazia">Lista vazia. Aperte <b>Editar a lista</b> e anote o que você faz todo dia ou toda semana.</p>');
    return;
  }
  trocarHTML($('objetivos-corpo'), `
    <table class="tabela objetivos-tabela"><thead><tr><th>Objetivo</th><th>Zera</th>${d.contas.map((n) => `<th class="c">${esc(n)}</th>`).join('')}</tr></thead>
    <tbody>${d.quadro.map((q) => `<tr><td><b>${esc(q.texto)}</b></td><td><small>${esc(q.virada)}<br>falta ${esc(horasMs(q.faltaMs))}</small></td>${d.contas.map((nick) => {
      const c = q.contas.find((x) => x.nick === nick);
      return c ? `<td class="c"><input type="checkbox" data-objetivo="${esc(q.id)}" data-nick="${esc(nick)}" aria-label="${esc(q.texto)}: ${esc(nick)}"${c.feito ? ' checked' : ''}></td>` : '<td class="c">—</td>';
    }).join('')}</tr>`).join('')}</tbody></table>`);
}
async function abrirObjetivos() {
  objetivosDados = await window.hub.objetivos();
  objetivosEditando = false;
  $('objetivos-status').textContent = '';
  desenharObjetivos();
  abrirDialogo($('objetivos'));
}
function lerRascunhoObjetivos() {
  document.querySelectorAll('.objetivos-edicao li[data-i]').forEach((li) => {
    const i = objetivosRascunho[Number(li.dataset.i)];
    if (!i) return;
    i.texto = li.querySelector('[data-campo="texto"]').value;
    i.zera = li.querySelector('[data-campo="zera"]').value;
  });
}
$('objetivos-editar').addEventListener('click', async () => {
  if (!objetivosEditando) {
    objetivosRascunho = objetivosDados.quadro.map((q) => ({ id: q.id, texto: q.texto, zera: q.zera }));
    objetivosEditando = true;
    desenharObjetivos();
    return;
  }
  lerRascunhoObjetivos();
  objetivosDados = await window.hub.salvarObjetivos(objetivosRascunho.filter((i) => i.texto.trim()));
  objetivosEditando = false;
  $('objetivos-status').textContent = 'Lista salva.';
  desenharObjetivos();
});
$('objetivos-corpo').addEventListener('click', (e) => {
  if (!objetivosEditando) return;
  const rem = e.target.closest('[data-remover]');
  const sug = e.target.closest('[data-sugestao]');
  if (!rem && !sug && e.target.id !== 'objetivo-novo') return;
  lerRascunhoObjetivos();
  if (rem) objetivosRascunho.splice(Number(rem.dataset.remover), 1);
  else if (objetivosRascunho.length < 30) objetivosRascunho.push({ id: novoIdObjetivo(), texto: sug ? sug.dataset.sugestao : '', zera: sug ? sug.dataset.zera : '18h' });
  desenharObjetivos();
  if (e.target.id === 'objetivo-novo') document.querySelector('.objetivos-edicao li:last-child input')?.focus();
});
$('objetivos-corpo').addEventListener('change', async (e) => {
  const c = e.target.closest('[data-objetivo]');
  if (!c) return;
  objetivosDados = await window.hub.marcarObjetivo(c.dataset.objetivo, c.dataset.nick, c.checked);
});

// Voto
let votoDados = [];
function desenharVoto() {
  trocarHTML($('voto-corpo'), `${votoDados.map((v) => {
    const estado = v.estado === 'pronto' ? '<span class="voto-estado pronto">Liberado agora</span>'
      : v.estado === 'esperando' ? `<span class="voto-estado">Volta em ${esc(horasMs(v.faltaMs))}</span>`
        : v.estado === 'desligado' ? '<span class="voto-estado">O voto está desligado no jogo agora</span>' : '<span class="voto-estado">Lendo…</span>';
    return `<section class="voto-conta"><h3>${esc(v.nick)}</h3>${estado}
      ${v.estado && v.estado !== 'lendo' ? `<dl class="voto-numeros"><div><dt>Votos</dt><dd>${inteiro(v.votos)}</dd></div><div><dt>Diamantes do voto</dt><dd>${inteiro(v.diamantes)}</dd></div><div><dt>Para o próximo</dt><dd>${inteiro(v.faltamVotos)} ${v.faltamVotos === 1 ? 'voto' : 'votos'}</dd></div></dl>` : ''}
      ${v.identificador ? `<p class="voto-nick">Na página, digite o nick <b translate="no">${esc(v.identificador)}</b>.</p>` : ''}
      <div class="voto-botoes"><button type="button" class="botao-pequeno"${v.url && v.estado === 'pronto' ? '' : ' disabled'} data-votar="${esc(v.nick)}">Abrir o voto</button>
      <button type="button" class="botao-pequeno botao-secundario"${v.url && v.estado === 'pronto' ? '' : ' disabled'} data-votar-fora="${esc(v.nick)}">No navegador</button></div>
      <p class="voto-retorno" data-voto-retorno="${esc(v.nick)}" role="status" aria-live="polite"></p></section>`;
  }).join('') || '<p class="lista-vazia">Nenhuma conta online para ler o voto.</p>'}
  <p class="caca-nota">O nick vai copiado para colar. Votar é com você.</p>`);
}
async function abrirVoto() {
  votoDados = await window.hub.votos(false);
  desenharVoto();
  abrirDialogo($('voto'));
  votoDados = await window.hub.votos(true);
  if ($('voto').open) desenharVoto();
}
$('voto-corpo').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-votar], [data-votar-fora]');
  if (!b) return;
  const nick = b.dataset.votar ?? b.dataset.votarFora;
  const r = await window.hub.abrirVoto(nick, b.dataset.votarFora != null ? 'navegador' : 'conta');
  const saida = [...$('voto-corpo').querySelectorAll('[data-voto-retorno]')].find((x) => x.dataset.votoRetorno === nick);
  if (!saida) return;
  if (!r?.ok) saida.textContent = 'O voto não abriu. Tente de novo.';
  else if (r.navegador) saida.textContent = 'Aberto no navegador.';
  else saida.textContent = r.copiado ? 'O nick foi copiado: cole na página.' : 'Janela do voto aberta.';
});

// Monitor
let monitorTimer = null;
function medidor(rotulo, valor, sub, maximo = 100) {
  const p = Math.max(0, Math.min(1, (valor ?? 0) / maximo));
  const r = 42;
  const volta = 2 * Math.PI * r;
  return `<div class="medidor"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${r}" class="medidor-fundo"/><circle cx="50" cy="50" r="${r}" class="medidor-valor" stroke-dasharray="${(volta * p).toFixed(1)} ${volta.toFixed(1)}" transform="rotate(-90 50 50)"/></svg>
    <div class="medidor-texto"><b>${valor == null ? '—' : rotulo}</b><small>${esc(sub)}</small></div></div>`;
}
function linhaDoTempo(amostras, campo, maximo) {
  if (amostras.length < 2) return '';
  const max = maximo ?? Math.max(1, ...amostras.map((a) => a[campo] ?? 0));
  const pts = amostras.map((a, i) => `${((i / (amostras.length - 1)) * 100).toFixed(1)},${(30 - ((a[campo] ?? 0) / max) * 28).toFixed(1)}`).join(' ');
  return `<svg class="monitor-linha" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}"/></svg>`;
}
async function desenharMonitor() {
  const m = await window.hub.monitor();
  const a = m?.amostras?.at(-1);
  if (!a) { trocarHTML($('monitor-corpo'), '<p class="lista-vazia">Lendo…</p>'); return; }
  const usadaPc = a.ramPcMb - a.ramLivreMb;
  const maiorParte = Math.max(1, ...Object.values(a.partes).map((p) => p.mb));
  trocarHTML($('monitor-corpo'), `
    <div class="monitor-medidores">
      <div class="monitor-cartao">${medidor(`${(a.cpuPc ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`, a.cpuPc, 'CPU do PC')}${linhaDoTempo(m.amostras, 'cpuPc', 100)}<small>o hub usa ${a.cpuHub.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</small></div>
      <div class="monitor-cartao">${medidor(`${inteiro(a.mbHub)} MB`, a.mbHub, 'memória do hub', a.ramPcMb)}${linhaDoTempo(m.amostras, 'mbHub')}<small>PC: ${inteiro(usadaPc)} de ${inteiro(a.ramPcMb)} MB em uso</small></div>
    </div>
    <h3 class="conta-sub">Para onde vai a memória</h3>
    <ul class="monitor-partes">${m.partes.map(([k, nome]) => {
      const p = a.partes[k] ?? { mb: 0, cpu: 0 };
      return `<li><span class="monitor-nome">${esc(nome)}</span><span class="monitor-barra" aria-hidden="true"><i data-largura="${((p.mb / maiorParte) * 100).toFixed(1)}"></i></span><b>${inteiro(p.mb)} MB</b><small>${p.cpu.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% CPU</small></li>`;
    }).join('')}</ul>
    ${(dados?.contas ?? []).some((c) => c.trafego) ? `<h3 class="conta-sub">Tráfego do jogo${dados?.economiaServidor === false ? '' : ' (economia ligada)'}</h3>
    <ul class="monitor-partes">${dados.contas.filter((c) => c.trafego).map((c) => `<li><span class="monitor-nome" translate="no">${esc(c.nick)}</span><span class="monitor-tipos">${c.trafego.tipos.map((x) => `${esc(x.t)} ${inteiro(x.porMin)}`).join(' · ')}</span><b>${inteiro(c.trafego.porMin)}/min</b><small>${c.trafego.kbPorMin.toLocaleString('pt-BR')} KB/min</small></li>`).join('')}</ul>` : ''}
    <p class="caca-nota">Para pesar menos, use menos quadros e ULTRA em Preferências > Desempenho.</p>`);
  aplicarMedidas($('monitor-corpo'));
}
async function abrirMonitor() {
  await desenharMonitor();
  abrirDialogo($('monitor'));
  clearInterval(monitorTimer);
  monitorTimer = setInterval(() => { if ($('monitor').open) desenharMonitor(); else clearInterval(monitorTimer); }, 5000);
}

// Novidades desta versão: sozinha uma vez depois de atualizar (só as versões novas); pela lateral, todas.
function desenharNovidades(lista, versao, depoisDeAtualizar) {
  trocarHTML($('novidades-corpo'), `
    ${depoisDeAtualizar ? `<p class="novidades-intro">O hub foi atualizado para a versão ${esc(versao)}. O que mudou:</p>` : ''}
    ${lista.map((n) => `<section class="novidades-versao"><h3>Versão ${esc(n.versao)}${n.versao === versao ? ' <span class="novidades-atual">instalada</span>' : ''}</h3>
      <ul>${n.itens.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></section>`).join('') || '<p class="lista-vazia">Sem novidades registradas.</p>'}`);
}
async function abrirNovidades(soAsNovas = null) {
  const r = soAsNovas ?? await window.hub.novidades();
  desenharNovidades(soAsNovas ? r.mostrar : r.todas, r.versao, !!soAsNovas);
  abrirDialogo($('novidades'));
}
window.hub.novidades().then((r) => { if (r?.mostrar?.length) setTimeout(() => abrirNovidades(r), 1500); }).catch(() => {});

// Relatar um problema: relatório de erro sem segredos, que você salva e anexa no GitHub.
async function abrirProblema() {
  $('problema-status').textContent = '';
  $('problema-pasta').hidden = true;
  $('problema-texto').textContent = await window.hub.relatorioDeErro();
  abrirDialogo($('problema'));
}
$('problema-salvar').addEventListener('click', async () => {
  const r = await window.hub.salvarRelatorioDeErro();
  if (r?.ok) { $('problema-status').textContent = `Salvo: ${r.nome}`; $('problema-pasta').hidden = false; }
  else if (r?.motivo) $('problema-status').textContent = `Não consegui salvar: ${r.motivo}`;
});
$('problema-pasta').addEventListener('click', () => window.hub.pastaDoRelatorio());
$('problema-github').addEventListener('click', () => window.hub.abrirProblemasNoGitHub());

// Alvos que abrem uma janela (avisos, Atividade, relatório flutuante, barra lateral).
function abrirAlvo(alvo) {
  if (!alvo || alvo === 'hub') return;
  if (alvo === 'mercado') abrirMercado();
  else if (alvo === 'prefs') abrirPrefs();
  else if (alvo === 'caca') abrirCaca('xp');
  else if (alvo === 'atividade') abrirAtividade();
  else if (alvo === 'pontos') abrirPontos();
  else if (alvo === 'objetivos') abrirObjetivos();
  else if (alvo === 'voto') abrirVoto();
  else if (alvo === 'monitor') abrirMonitor();
  else if (alvo === 'passe') abrirPasse();
  else if (alvo === 'novidades') abrirNovidades();
  else if (alvo === 'problema') abrirProblema();
  else if (alvo.startsWith('conta:')) abrirConta(alvo.slice(6));
  else if (alvo.startsWith('compra:')) abrirCompraDoAviso(alvo);
  else if (alvo === 'financas' || alvo === 'galeria') executarAcao(alvo);
  else if (dados?.contas?.some((c) => c.nick === alvo)) { contaAtual = alvo; desenharTopo(); desenharConta(); desenharFeed(); }
}

// Passe de Batalha: a trilha de cada conta e o resgate sozinho (desligado até você ligar).
async function desenharPasse() {
  const r = await window.hub.passe();
  $('passe-auto').checked = !!r?.ligado;
  const contas = r?.contas ?? [];
  const cartao = (c) => {
    const situacao = !c.nivelOk ? `<span class="passe-estado">Libera no nível ${inteiro(c.nivelMin)}</span>`
      : c.pendente ? `<span class="passe-estado pendente">${c.jaPegouHoje ? 'Falta o prêmio Premium de hoje' : 'Prêmio de hoje para resgatar'}</span>`
        : '<span class="passe-estado pego">Hoje já resgatado</span>';
    const barra = `<span class="passe-trilha" aria-hidden="true"><i data-largura="${((Math.min(c.dias, c.degrau - (c.jaPegouHoje ? 0 : 1)) / c.dias) * 100).toFixed(1)}"></i></span>`;
    const premios = c.hoje ? `<div class="passe-premios"><div><small>Grátis</small>${c.hoje.free.map((p) => `<span>${esc(p)}</span>`).join('')}</div><div${c.premium ? '' : ' class="passe-sem-premium"'}><small>Premium</small>${c.hoje.vip.map((p) => `<span>${esc(p)}</span>`).join('')}</div></div>` : '';
    const quando = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const premium = c.premium
      ? `<span class="passe-premium on" title="O Passe Premium libera a trilha Premium do Passe. É outro produto, separado do VIP.">Passe Premium até ${esc(quando(c.premiumAte))}${c.premiumAteDia ? ` · cobre até o Dia ${inteiro(c.premiumAteDia)}` : ''}</span>`
      : `<span class="passe-premium">Sem Passe Premium${c.premiumVenceuEm ? ` (acabou em ${esc(quando(c.premiumVenceuEm))})` : ''}</span>`;
    const baus = c.baus?.length ? `<p class="passe-baus">Próximo baú: ${c.baus.slice(0, 1).map((b) => `Dia ${inteiro(b.dia)} ${b.emDias === 0 ? '(hoje)' : b.emDias === 1 ? '(amanhã)' : `(em ${inteiro(b.emDias)} dias)`}`).join(' · ')}</p>` : '';
    return `<section class="passe-conta">
      <div class="passe-topo"><h3>${esc(c.nick)}</h3>${situacao}</div>
      ${premium}
      <div class="passe-dia"><b>Dia ${inteiro(c.degrau)}</b><small>de ${inteiro(c.dias)}</small>${barra}</div>
      ${c.quebrou && !c.jaPegouHoje ? '<p class="passe-alerta">Faltou um dia: a trilha voltou ao Dia 1.</p>' : ''}
      ${c.hoje ? `<h4>${c.jaPegouHoje ? 'Prêmio de hoje (já na conta)' : 'Prêmio de hoje'}${c.hoje.bau ? ' · baú' : ''}</h4>${premios}` : ''}
      ${baus}
      <p class="passe-rodape">${c.viradaEm ? `O dia vira em ${esc(horasMs(c.viradaEm - Date.now()))}` : ''}</p>
    </section>`;
  };
  const comPremium = contas.filter((c) => c.premium).length;
  trocarHTML($('passe-corpo'), `${contas.length ? `<p class="passe-resumo">Passe Premium em <b>${inteiro(comPremium)} de ${inteiro(contas.length)}</b> ${contas.length === 1 ? 'conta' : 'contas'}.</p>` : ''}${contas.map(cartao).join('') || '<p class="lista-vazia">Nenhuma conta no hub.</p>'}
    <p class="caca-nota">Pular um dia volta ao Dia 1.</p><p class="caca-nota">Resgatar sozinho: contas de nível 10+, logo depois da meia-noite de Brasília. Nunca compra o Premium.</p>`);
  aplicarMedidas($('passe-corpo'));
}
async function abrirPasse() { await desenharPasse(); abrirDialogo($('passe')); }
$('passe-auto').addEventListener('change', async (e) => { await window.hub.passeAuto(e.target.checked); desenharPasse(); });

// Popup do "Como funciona": fecha no botão, no Esc ou clicando fora.
$('info-popup-fechar').addEventListener('click', () => $('info-popup').close());
$('info-popup').addEventListener('close', () => { if ($('info-popup').dataset.escondeuJogo === 'true') window.hub.sobreposicao(false); });
$('info-popup').addEventListener('click', (e) => { if (e.target === $('info-popup')) $('info-popup').close(); });
arrumarInfos();

// ---------- visão geral das contas ----------
// Cada conta num "mini aparelho": o visor com o pokémon que está caçando e os níveis, o ritmo e o estoque.
// É uma escolha (botão Visão geral, Ctrl 0): desligada, a tela volta a ser a de sempre, com uma conta só.
let visaoGeral = false;
window.hub.lerPrefs().then((p) => { if (p?.visaoGeral) ligarVisaoGeral(true, false); if (p?.livesPainel === false) mostrarPainelLives(false, false); }).catch(() => {});
// 1.3: botão Lives no topo: esconde ou mostra o painel das lives; sem ele, as contas ocupam a largura toda.
function mostrarPainelLives(sim, guardar = true) {
  const b = $('lives-painel');
  b.setAttribute('aria-pressed', String(sim));
  b.title = sim ? 'Esconder o painel das lives (elas continuam rodando)' : 'Mostrar o painel das lives';
  document.querySelector('.principal').classList.toggle('sem-lives', !sim);
  arrumarBotaoLives();
  if (guardar) window.hub.painelLives(sim);
  requestAnimationFrame(() => { window.dispatchEvent(new Event('resize')); if (sim) ajustarVideos(); });
}
$('lives-painel').addEventListener('click', () => {
  // Com o jogo ocupando a janela, o painel está atrás dele: o botão reduz o jogo e mostra as lives.
  if (document.body.classList.contains('jogo-expandido')) { expandirJogo(false); mostrarPainelLives(true); if (janelaEstreita.matches) mostrarSoLives(true); return; }
  if (janelaEstreita.matches) { mostrarSoLives(!document.querySelector('.principal').classList.contains('so-lives')); return; }
  mostrarPainelLives($('lives-painel').getAttribute('aria-pressed') !== 'true');
});
// Janela estreita (dividida com outro programa): cabe um lado por vez, a conta ou as lives. O botão Lives troca.
const janelaEstreita = window.matchMedia('(max-width: 1023px)');
function mostrarSoLives(sim) {
  const p = document.querySelector('.principal');
  if (sim && p.classList.contains('sem-lives')) mostrarPainelLives(true); // estava escondido: volta a aparecer
  p.classList.toggle('so-lives', sim);
  arrumarBotaoLives();
  requestAnimationFrame(() => { window.dispatchEvent(new Event('resize')); ajustarVideos(); if (dados) enviarLimitesDasLives(); enviarLimitesDoVisor(); });
}
function arrumarBotaoLives() {
  const p = document.querySelector('.principal');
  const b = $('lives-painel');
  const lives = janelaEstreita.matches ? p.classList.contains('so-lives') : !p.classList.contains('sem-lives');
  b.setAttribute('aria-pressed', String(lives));
  if (janelaEstreita.matches) b.title = lives ? 'Voltar para a conta' : 'Ver as lives';
}
janelaEstreita.addEventListener('change', () => { document.querySelector('.principal').classList.remove('so-lives'); arrumarBotaoLives(); });
arrumarBotaoLives();
async function ligarVisaoGeral(sim, guardar = true) {
  visaoGeral = !!sim && (dados?.contas?.length ?? 0) > 0;
  if (!visaoGeral && window.jogosLado?.ligado()) await window.jogosLado.ligar(false);
  if (visaoGeral && jogosAbertos().length) { // os cartões mostram a conta pela conexão leve, que volta quando o jogo fecha
    dados.visores = [];
    window.hub.fecharJogo().catch(() => {});
  }
  $('visao-botao').setAttribute('aria-pressed', String(visaoGeral));
  document.querySelector('.coluna-conta').classList.toggle('em-visao-geral', visaoGeral);
  $('visao-geral').hidden = !visaoGeral;
  $('visao-barra').hidden = !visaoGeral;
  if (guardar) window.hub.salvarVisao(visaoGeral);
  desenharVisaoGeral();
  if (dados) desenharConta();
}
$('visao-botao').addEventListener('click', () => {
  if (document.querySelector('.principal').classList.contains('so-lives')) { mostrarSoLives(false); if (visaoGeral) return; } // as lives estavam na frente
  ligarVisaoGeral(!visaoGeral);
});
function barraMini(pct, classe) {
  return `<span class="mini-barra ${classe}" aria-hidden="true"><span data-largura="${pct == null ? 0 : (pct * 100).toFixed(1)}"></span></span>`;
}
// 1.3: o cartão retrô (visor creme do jogo) com os números do estilo Hubzy: drops raros, mochila, Treinador com os
// bônus de XP, XP / Gold / Abatidos com o valor por hora, tempo e lucro. Depot e verificação só quando pedem atenção.
// Os números ficam na Atkinson: na letra pixelada o 5 parece S.
function cartaoNovo(c) {
  const k = c.extras?.cartao;
  const pk = c.ativo;
  const t = k?.treinador ?? {};
  const novos = dados.atividadePorConta?.[c.nick] ?? 0;
  const campo = { emCampo: true, nivel: true, sessao: true, custos: true, depot: true, ...(dados.cartaoCampos ?? {}) };
  const porH = (v, fmt = compacto) => (v ? `<dd class="dl-nota"><small>${fmt(v)}/h</small></dd>` : '');
  const teto = c.teto;
  const alerta = [
    c.captcha ? '<p class="cn-alerta" role="alert">Verificação de humano: abra o jogo</p>' : '',
    campo.depot && teto && (teto.nivelDepot || teto.nivelColecao === 'cheio') ? `<p class="cn-alerta">${teto.nivelColecao === 'cheio' ? 'Coleção cheia' : `Depot ${inteiro(teto.depot)} / ${inteiro(teto.maxDepot)}`}</p>` : '',
  ].join('');
  // O time de ponta a ponta do visor, com o brilho no canto de quem é Shiny.
  const time = campo.emCampo ? c.equipe ?? [] : [];
  const equipe = time.length ? `<div class="mini-equipe" aria-label="Pokémon em campo">${time.map((p) => `<span class="mini-pk${p.desmaiado ? ' desmaiado' : ''}${p.ativo ? ' ativo' : ''}${p.shiny ? ' shiny' : ''}" title="${esc(`${p.nome ?? 'pokémon'}${p.shiny ? ' shiny' : ''}${p.nivel != null ? ` nv ${p.nivel}` : ''}${p.desmaiado ? ' · desmaiado' : ''}`)}">${icPkFluido([...(p.looktypes ?? []), ltDoNome(p.nome)])}${p.shiny ? icShiny() : ''}${p.desmaiado ? '<i aria-hidden="true">✕</i>' : ''}${campo.nivel && p.nivel != null ? `<small>${inteiro(p.nivel)}</small>` : ''}</span>`).join('')}</div>` : '';
  const bonus = t.bonusPct ? `<div class="cn-bonus-linha"><b>+${t.bonusPct}% XP</b>${(t.selos ?? []).map((x) => `<span>${esc(x.nome)} +${x.pct}%</span>`).join('')}</div>` : '';
  const visor = `<div class="mini-visor">
      <div class="mini-visor-topo"><span>${esc(c.mapa ? c.mapa.replace(/[-_]/g, ' ') : 'sem hunt')}</span><span>${campo.nivel && c.nivel != null ? `treinador nv ${inteiro(c.nivel)}` : ''}</span></div>
      ${campo.emCampo ? `<div class="mini-palco"><div class="mini-alvo">${pk ? icPkFluido([...(pk.looktypes ?? []), ltDoNome(pk.nome)]) : ''}<div class="mini-alvo-texto"><b>${esc(pk?.nome ?? '—')}${pk?.shiny ? ` ${icShiny()}` : ''}</b><small>${campo.nivel && pk?.nivel != null ? `nv ${inteiro(pk.nivel)}` : ''}</small></div></div></div>${equipe}` : ''}
      ${campo.nivel ? `<div class="mini-barras">${c.nivel != null ? barraMini(c.nivelPct, 'treinador') : ''}${pk?.nivel != null ? barraMini(pk.pct, 'pokemon') : ''}</div>` : ''}
      ${bonus}
    </div>`;
  const drops = k ? `<div class="cn-drops">${k.drops.map((d) => `<span class="cn-drop${d.n ? '' : ' zero'}" title="${esc(d.nome)}">${icItem(d.id, 26)}<b>${inteiro(d.n)}</b></span>`).join('')}</div>` : '';
  const numeros = campo.sessao && k ? `<dl class="mini-ritmo cn-ritmo">
      <div><dt>XP</dt><dd>${compacto(t.xp ?? 0)}</dd>${porH(t.xpH)}</div>
      <div><dt>Gold</dt><dd>${compacto(t.ouro ?? 0)}</dd>${porH(t.ouroH)}</div>
      <div><dt>Abatidos</dt><dd>${inteiro(t.abates ?? 0)}</dd>${porH(t.abatesH, inteiro)}</div>
    </dl>` : '';
  const mochila = (k?.mochila ?? []).map((m) => `<span class="mini-estoque${m.baixo ? ' baixo' : ''}" title="${esc(m.nome)}${m.baixo ? ' · acaba em menos de 2 h' : ''}">${m.tipo === 'ball' ? icBola(m.id, 16) : icItem(m.id, 16)}<b>${compacto(m.qtd)}</b></span>`).join('');
  const tempo = campo.sessao && k ? `<span class="cn-tempo" title="Tempo online">⏱ <b>${esc(horasMinutos(k.tempoMs))}</b></span>` : '';
  const lucro = campo.custos && k?.lucro != null ? `<span class="cn-lucro${k.lucro < 0 ? ' neg' : ''}" title="Lucro da sessão">Lucro <b>${compacto(k.lucro)}</b></span>` : '';
  return `<article class="mini-aparelho cartao-novo${c.captcha ? ' com-captcha' : ''}${c.nick === contaAtual ? ' atual' : ''}${c.principal && dados.contas.length > 1 ? ' mini-principal' : ''}" data-nick="${esc(c.nick)}" tabindex="0" role="button" aria-label="${esc(`Abrir ${c.nick}`)}">
    <header class="mini-cabeca"><span class="luz ${classeDe(c.status)}" aria-hidden="true"></span><b class="mini-nick" translate="no">${esc(c.nick)}</b>${c.principal && dados.contas.length > 1 ? '<span class="mini-estrela" title="Conta principal">★</span>' : ''}${c.vip?.ativo ? '<span class="mini-vip">VIP</span>' : ''}${novos ? `<span class="mini-avisos" title="${novos} avisos novos">${novos > 9 ? '9+' : novos}</span>` : ''}<span class="mini-situacao">${esc(c.rotulo ?? c.status ?? '')}</span></header>
    ${alerta}${visor}${drops}${numeros}
    ${mochila || tempo || lucro ? `<div class="mini-rodape">${mochila}<span class="cn-fim">${tempo}${lucro}</span></div>` : ''}
  </article>`;
}
function horasMinutos(ms) {
  const min = Math.floor((Number(ms) || 0) / 60_000);
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
}
function cartaoDaConta(c) {
  return cartaoNovo(c);
}
function desenharVisaoGeral() {
  if (!visaoGeral || !dados) return;
  if (window.jogosLado?.ligado()) { window.jogosLado.desenhar(); return; }
  const el = $('visao-geral');
  el.dataset.n = String(dados.contas.length);
  // Na mesma ordem das abas: a principal primeiro.
  const contas = [...dados.contas].sort((a, b) => (b.principal === true) - (a.principal === true));
  trocarHTML(el, contas.map(cartaoDaConta).join('') || '<p class="lista-vazia">Nenhuma conta no hub ainda.</p>');
  aplicarMedidas(el);
  planejarCartoes();
}
// O cartão mais completo em que todas as contas cabem juntas; se nem o menor couber, viram páginas.
const PLANOS_CARTOES = ['folgado', 'compacto', 'enxuto', 'mini'];
let planoCartoes = '';
function planejarCartoes() {
  const el = $('visao-geral');
  if (el.hidden || !el.clientHeight) return;
  const barra = el.paginador?.barra;
  const altura = el.clientHeight + (barra && !barra.hidden ? barra.offsetHeight : 0);
  const chave = [el.clientWidth, altura, el.children.length, el.querySelectorAll('.cn-alerta').length].join();
  if (chave === planoCartoes) return;
  planoCartoes = chave;
  el.querySelectorAll('.pg-fora').forEach((x) => x.classList.remove('pg-fora'));
  if (barra) barra.hidden = true;
  for (const p of PLANOS_CARTOES) {
    el.dataset.plano = p;
    if (el.scrollHeight <= el.clientHeight + 1) break;
  }
  requestAnimationFrame(() => el.paginador?.pedir());
}
new ResizeObserver(() => planejarCartoes()).observe($('visao-geral'));
function abrirDaVisaoGeral(nick) {
  if (!nick) return;
  contaAtual = nick;
  window.hub.verContaNaAtividade(nick);
  ligarVisaoGeral(false);
  desenharTopo();
  desenharConta();
  desenharFeed();
}
$('visao-geral').addEventListener('click', (e) => abrirDaVisaoGeral(e.target.closest('.mini-aparelho')?.dataset.nick));
$('visao-geral').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirDaVisaoGeral(e.target.closest('.mini-aparelho')?.dataset.nick); } });

// ---------- atalhos de teclado ----------
// Ctrl 1 a 4: a conta daquela posição · Ctrl G: visão geral · Ctrl J: ver o jogo / voltar à telinha ·
// Ctrl H: Onde caçar · Ctrl K: Conta · Ctrl L: Atividade · F1: esta lista. Com a tela do jogo aberta,
// Ctrl + / − / 0 continuam sendo o zoom do jogo.
const ATALHOS = [
  ['Ctrl 1 a 4', 'Conta 1 a 4'],
  ['Ctrl G', 'Visão geral'],
  ['Ctrl J', 'Ver o jogo ou voltar'],
  ['Ctrl H', 'Onde caçar'],
  ['Ctrl K', 'Janela da conta'],
  ['Ctrl L', 'Atividade'],
  ['Ctrl + / − / 0', 'Zoom do jogo'],
  ['Esc', 'Fecha a janela aberta'],
  ['F1', 'Esta lista de atalhos'],
];
function abrirAtalhos() {
  $('info-popup-titulo').textContent = 'Atalhos do teclado';
  const corpo = $('info-popup-corpo');
  corpo.innerHTML = `<dl class="atalhos-lista">${ATALHOS.map(([k, t]) => `<div><dt>${k.split(' ').map((p) => (/^[a-zA-Z0-9+−]+$/.test(p) && p !== 'a' ? `<kbd>${esc(p)}</kbd>` : esc(p))).join(' ')}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl>`;
  const pop = $('info-popup');
  if (!pop.open) {
    pop.dataset.escondeuJogo = String(!document.querySelector('dialog[open]'));
    if (pop.dataset.escondeuJogo === 'true') window.hub.sobreposicao(true);
    pop.showModal();
  }
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'F1') { e.preventDefault(); abrirAtalhos(); return; }
  if (!e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
  const k = e.key.toLowerCase();
  const aberto = document.querySelector('dialog[open]');
  if (/^[1-4]$/.test(k)) {
    const c = dados?.contas?.[Number(k) - 1];
    if (!c) return;
    e.preventDefault();
    if (aberto) aberto.close();
    contaAtual = c.nick;
    if (window.jogosLado.ligado()) window.jogosLado.ampliar(c.nick);
    else if (visaoGeral) ligarVisaoGeral(false);
    window.hub.verContaNaAtividade(c.nick);
    desenharTopo(); desenharConta(); desenharFeed();
    return;
  }
  const acoes = {
    g: () => ligarVisaoGeral(!visaoGeral),
    j: async () => { if (visaoGeral) await ligarVisaoGeral(false); $('ver-jogo').click(); },
    h: () => $('abrir-caca').click(),
    k: () => $('abrir-conta').click(),
    l: () => abrirAtividade(),
  };
  if (!acoes[k]) return;
  e.preventDefault();
  if (aberto && k !== 'g') aberto.close();
  acoes[k]();
});

// Ícone para o aviso do Discord/Telegram: recorta o pokémon da folha de ícones do jogo (ou usa o retrato),
// ou o ícone do item, e devolve um PNG. Só desenha: nada sai daqui além da imagem pedida.
const imagensCarregadas = new Map();
function carregarImagem(src) {
  if (!imagensCarregadas.has(src)) {
    imagensCarregadas.set(src, new Promise((ok, falha) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = falha; i.src = src; }));
  }
  return imagensCarregadas.get(src);
}
async function iconeComoPng({ pokemon, nome, item }) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  if (item != null) {
    const src = icones?.itens?.[String(item)];
    if (!src) return null;
    const img = await carregarImagem(src);
    c.width = 96; c.height = 96; ctx.imageSmoothingEnabled = false;
    const k = Math.min(96 / img.naturalWidth, 96 / img.naturalHeight);
    ctx.drawImage(img, (96 - img.naturalWidth * k) / 2, (96 - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
    return c.toDataURL('image/png');
  }
  const lts = [...(pokemon ?? []), ltDoNome(nome)].map(Number).filter((x) => x > 1);
  const a = icones?.atlas;
  for (const lt of lts) {
    const slot = a?.slots?.[String(lt)];
    if (!slot) continue;
    const img = await carregarImagem(a.imagem);
    c.width = a.cell * 2; c.height = a.cell * 2; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, slot[0] * a.cell, slot[1] * a.cell, a.cell, a.cell, 0, 0, a.cell * 2, a.cell * 2);
    return c.toDataURL('image/png');
  }
  return lts.length ? retratoDe(lts[0]) : null;
}
window.hub.aoPedirIcone(async (p) => {
  let url = null;
  try { url = await iconeComoPng(p); } catch { url = null; }
  window.hub.respostaIcone(p.id, typeof url === 'string' && url.startsWith('data:image/png;base64,') ? url : null);
});

// ---------- Meus pokémons para farm (ranking da conta) ----------
// Para o ativo, os da equipe e os de maior nível (até 20): a melhor hunt liberada em XP/h e em ouro/h, pelo
// mesmo motor do Onde caçar. Calcula ao abrir (leva alguns segundos) e guarda até você pedir de novo.
const rankingDialogo = $('ranking');
let rankingDados = null;
let rankingDe = null;
let rankingOrdem = 'xp';
window.hub.aoProgressoDoRanking(({ feitos, total }) => {
  if (rankingDialogo.open && total) $('ranking-status').textContent = `Calculando ${Math.min(feitos + 1, total)} de ${total} pokémons…`;
});
async function abrirRanking(forcar = false) {
  if (!contaAtual) return;
  abrirDialogo(rankingDialogo);
  if (!forcar && rankingDados && rankingDe === contaAtual) { desenharRanking(); return; }
  rankingDados = null;
  rankingDe = contaAtual;
  $('ranking-corpo').innerHTML = '<div class="caca-estado">Calculando a melhor hunt de cada pokémon…</div>';
  $('ranking-status').textContent = 'Calculando…';
  const r = await window.hub.rankingDaConta(contaAtual);
  if (rankingDe !== contaAtual) return;
  rankingDados = r;
  $('ranking-status').textContent = '';
  desenharRanking();
}
function desenharRanking() {
  const r = rankingDados;
  if (!r) return;
  if (!r.ok) { $('ranking-corpo').innerHTML = `<div class="caca-estado">${esc(r.erro ?? 'Não deu para calcular agora.')}</div>`; return; }
  const sel = $('ranking-tipo');
  const tipos = [...new Set(r.linhas.flatMap((l) => l.tipos))].sort((a, b) => (TIPO_PT[a] ?? a).localeCompare(TIPO_PT[b] ?? b));
  const escolhido = sel.value;
  sel.innerHTML = `<option value="">todos</option>${tipos.map((t) => `<option value="${esc(t)}">${esc(TIPO_PT[t] ?? t)}</option>`).join('')}`;
  sel.value = tipos.includes(escolhido) ? escolhido : '';
  const lista = r.linhas.filter((l) => !sel.value || l.tipos.includes(sel.value))
    .sort((a, b) => (rankingOrdem === 'ouro' ? (b.melhorOuro?.ouroH ?? 0) - (a.melhorOuro?.ouroH ?? 0) : (b.melhorXp?.xpH ?? 0) - (a.melhorXp?.xpH ?? 0)));
  const melhor = lista[0];
  const linhas = lista.map((l, i) => `<tr class="${l.ativo ? 'atual' : ''}">
    <td class="n">${i + 1}</td>
    <td class="hunt">${icPk([...(l.looktypes ?? []), ltDoNome(l.nome)], 28)}<b>${esc(l.nome)}</b>${l.shiny ? ` <span class="marca-shiny" title="Shiny">${icShiny()}</span>` : ''}<small>nível ${inteiro(l.nivel)}${l.ativo ? ' · caçando agora' : l.equipe ? ' · na equipe' : ''}${l.inicial ? ' · inicial' : ''}</small></td>
    <td>${l.tipos.map((t) => esc(TIPO_PT[t] ?? t)).join(' / ')}</td>
    <td>${l.melhorXp ? esc(l.melhorXp.nome) : '—'}</td>
    <td class="n" data-v="${l.melhorXp?.xpH ?? 0}">${l.melhorXp ? inteiro(l.melhorXp.xpH) : '—'}</td>
    <td class="n" data-v="${l.melhorXp?.abatesH ?? 0}">${l.melhorXp ? inteiro(l.melhorXp.abatesH) : '—'}</td>
    <td>${l.melhorOuro ? esc(l.melhorOuro.nome) : '—'}</td>
    <td class="n" data-v="${l.melhorOuro?.ouroH ?? 0}">${l.melhorOuro ? inteiro(l.melhorOuro.ouroH) : '—'}</td></tr>`);
  const ativo = r.linhas.find((l) => l.ativo);
  const ganho = ativo && melhor && melhor !== ativo && rankingOrdem === 'xp' && ativo.melhorXp?.xpH ? melhor.melhorXp.xpH / ativo.melhorXp.xpH - 1 : null;
  trocarHTML($('ranking-corpo'), `<div class="caca-resumo">
      <div><span class="rotulo">Melhor para ${rankingOrdem === 'ouro' ? 'ouro' : 'XP'}</span><b>${melhor ? esc(melhor.nome) : '—'}</b><span class="rotulo">${melhor ? `em ${esc((rankingOrdem === 'ouro' ? melhor.melhorOuro : melhor.melhorXp)?.nome ?? '—')}` : ''}</span></div>
      <div><span class="rotulo">${rankingOrdem === 'ouro' ? 'Ouro' : 'XP'} por hora</span><b>${melhor ? inteiro(rankingOrdem === 'ouro' ? melhor.melhorOuro?.ouroH : melhor.melhorXp?.xpH) : '—'}</b><span class="rotulo">estimado</span></div>
      <div><span class="rotulo">Caçando agora</span><b>${ativo ? esc(ativo.nome) : '—'}</b><span class="rotulo ${ganho > 0.005 ? 'ganho' : ''}">${ganho > 0.005 ? `o melhor rende ${Math.round(ganho * 100)}% a mais` : ativo ? 'já é o melhor desta lista' : ''}</span></div>
      <div><span class="rotulo">Calculados</span><b>${inteiro(r.linhas.length)}</b><span class="rotulo">de ${inteiro(r.total)}</span></div>
    </div>
    ${tabela(['#', 'Pokémon', { t: 'Elemento', cede: true }, 'Melhor hunt (XP)', { t: 'XP/h', n: true }, { t: 'Abates/h', n: true, cede: true }, 'Melhor hunt (ouro)', { t: 'Ouro/h', n: true }], linhas, 'Nenhum pokémon desse elemento.')}
    <p class="caca-nota">Entram a equipe e os de maior nível, até 20, só em hunts liberadas.</p>`);
  $('ranking-corpo').querySelectorAll('table.caca-tabela').forEach((t, i) => ligarTabela(t, `ranking:${i}`, { chips: [] }));
}
$('ranking-tipo').addEventListener('change', desenharRanking);
$('ranking-ordem').addEventListener('click', (e) => {
  const b = e.target.closest('[data-rk]');
  if (!b) return;
  rankingOrdem = b.dataset.rk;
  $('ranking-ordem').querySelectorAll('[data-rk]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  desenharRanking();
});
$('ranking-recalcular').addEventListener('click', () => abrirRanking(true));
$('ranking-fechar').addEventListener('click', () => rankingDialogo.close());
rankingDialogo.addEventListener('close', () => window.hub.sobreposicao(false));

// ---------- compras no Mercado da Comunidade (só com o seu clique) ----------
// Duas formas, as mesmas da tela do jogo: um anúncio da vitrine de pokémon, ou "Comprar em quantidade" de um item
// (o jogo junta os anúncios mais baratos). Escolha a conta, confira o preço e confirme: o hub manda o pedido uma vez.
const compraDialogo = $('compra');
let compraAtual = null; // { tipo: 'anuncio', anuncio } | { tipo: 'lote', itemId, nome, moeda, qtd }
let compraCtx = null;
let compraConta = null;
let compraCotacao = null;
let compraTimer = null;
const unidMoeda = (m) => (m === 'orb' ? 'gemas' : 'ouro');
const icMoeda = (m, px = 16) => { const src = icones?.moedas?.[m === 'orb' ? 'gemas' : 'ouro']; return src ? `<img class="moeda-ic" src="${esc(src)}" width="${px}" height="${px}" alt="" aria-hidden="true">` : ''; };
const valorMoeda = (v, m) => `<span class="compra-valor">${icMoeda(m)}<b>${inteiro(v)}</b> <small class="unid">${unidMoeda(m)}</small></span>`;
const mesmoNick = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();
const historicoDeCompras = (lista = []) => (lista.length
  ? lista.slice(0, 6).map((r) => `<li class="compra-estado-${esc(r.estado)}"><span class="atividade-hora">${esc(quandoFoi(r.em))}</span><span class="compra-h-nick" translate="no">${esc(r.nick)}</span><b>${esc(r.descricao)}</b><span>${inteiro(r.valor)} ${unidMoeda(r.moeda)}</span><em>${esc(r.estadoTexto ?? r.estado)}</em>${r.detalhe ? `<small>${esc(r.detalhe)}</small>` : ''}</li>`).join('')
  : '<li class="caca-nota fica">Nenhuma compra feita pelo hub ainda.</li>');

async function abrirCompra(alvo) {
  compraAtual = { ...alvo };
  compraCotacao = null;
  compraCtx = await window.hub.contextoDeCompras();
  const online = (compraCtx.contas ?? []).filter((c) => c.online);
  compraConta = (online.find((c) => c.nick === compraCtx.principal) ?? online[0] ?? compraCtx.contas?.[0])?.nick ?? null;
  $('compra-titulo').textContent = alvo.tipo === 'lote' ? 'Comprar em quantidade' : 'Comprar no Mercado';
  $('compra-status').textContent = '';
  if (!compraDialogo.open) { window.hub.sobreposicao(true); compraDialogo.showModal(); }
  desenharCompra();
  clearInterval(compraTimer);
  compraTimer = setInterval(tiqueDaCompra, 1000);
}

function moedaDaCompra() { return compraAtual?.tipo === 'anuncio' ? compraAtual.anuncio.moeda : compraAtual?.moeda ?? 'gold'; }
function contaDaCompra() { return compraCtx?.contas?.find((c) => c.nick === compraConta) ?? null; }
function saldoDaCompra() { const c = contaDaCompra(); return c ? (moedaDaCompra() === 'orb' ? c.gemas : c.ouro) : 0; }

function desenharCompra() {
  if (!compraAtual || !compraCtx) return;
  const moeda = moedaDaCompra();
  const contas = (compraCtx.contas ?? []).map((c) => `<button type="button" data-compra-conta="${esc(c.nick)}" aria-pressed="${c.nick === compraConta}"${c.online ? '' : ' disabled'}><span translate="no">${esc(c.nick)}</span><small>${c.online ? `${compacto(moeda === 'orb' ? c.gemas : c.ouro)} ${unidMoeda(moeda)}` : 'fora da conexão leve'}</small></button>`).join('');
  const corpo = compraAtual.tipo === 'anuncio' ? blocoCompraAnuncio(compraAtual.anuncio) : blocoCompraLote();
  $('compra-corpo').innerHTML = `
    <div class="compra-contas"><span class="vt-rot">Comprar com a conta:</span><div class="caca-ordem compra-contas-lista" role="group" aria-label="Conta que compra">${contas || '<span class="caca-nota">Nenhuma conta no hub.</span>'}</div></div>
    ${compraCtx.parado ? '<p class="conta-aviso">Parar tudo está ligado: nenhuma compra sai.</p>' : ''}
    ${corpo}
    <h3 class="conta-sub">Compras feitas pelo hub</h3>
    <ul class="compra-historico" id="compra-historico">${historicoDeCompras(compraCtx.historico)}</ul>
    <p class="caca-nota">Cada compra sai só do seu clique em Confirmar. Gemas só com a opção em Preferências &gt; Compras.</p><p class="caca-nota">Se o jogo pedir o código de duas etapas, termine na janela do jogo. Entre contas suas, só pelo Mercado e por sua conta e risco: a compra não se desfaz.</p>`;
  aplicarMedidas($('compra-corpo'));
}

function avisosDaCompra({ moeda, valor, vendedor = null, vendedoresDaCasa = [] }) {
  const conta = contaDaCompra();
  const saldo = saldoDaCompra();
  const casa = vendedor && (compraCtx.contas ?? []).some((c) => mesmoNick(c.nick, vendedor));
  const lista = [
    !conta?.online ? 'Escolha uma conta online. Com o jogo aberto, compre por lá.' : null,
    vendedor && conta && mesmoNick(conta.nick, vendedor) ? 'O anúncio é desta mesma conta: escolha outra conta para comprar.' : casa ? `O vendedor ${vendedor} é uma conta sua. Os Termos permitem negociar entre as suas contas só pelo Mercado, por sua conta e risco: a compra não se desfaz.` : null,
    vendedoresDaCasa.length ? `Entre os anúncios há conta sua (${vendedoresDaCasa.join(', ')}). Os Termos permitem negociar entre as suas contas só pelo Mercado, por sua conta e risco: a compra não se desfaz.` : null,
    moeda === 'orb' && !compraCtx.gemas ? 'Compra em Gemas desligada. Para liberar: Preferências > Compras.' : null,
    conta?.pedeCodigo ? 'Esta conta pede o código de duas etapas para comprar no Mercado: compre pela janela do jogo.' : null,
    valor != null && conta?.online && valor > saldo ? `Saldo insuficiente nesta conta: tem ${inteiro(saldo)} ${unidMoeda(moeda)}.` : null,
  ].filter(Boolean);
  const bloqueia = !conta?.online || (vendedor && conta && mesmoNick(conta.nick, vendedor)) || (moeda === 'orb' && !compraCtx.gemas) || conta?.pedeCodigo || (valor != null && valor > saldo) || compraCtx.parado;
  return { html: lista.map((t) => `<p class="conta-aviso">${esc(t)}</p>`).join(''), bloqueia: !!bloqueia, saldo };
}

function blocoCompraAnuncio(x) {
  const nota = (n) => (n == null ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const falta = Math.max(0, (x.compravelEm ?? 0) - Date.now());
  const av = avisosDaCompra({ moeda: x.moeda, valor: x.preco, vendedor: x.vendedor });
  return `<div class="compra-palco">
      ${icPk([x.lt, ltDoNome(x.nome)], 56)}
      <div class="compra-ficha"><b>${x.shiny ? 'Shiny ' : ''}${esc(x.nome ?? `#${x.speciesId}`)}</b><span>nível ${x.nivel ?? '—'} · P${x.potencia ?? 0} · nota agora ${nota(x.notaAtual)}${x.final && !x.jaFinal ? ` · ${esc(x.final.nome)} ${nota(x.final.nota)}` : ''}</span><span>vendido por <b translate="no">${esc(x.vendedor ?? '—')}</b></span></div>
      <div class="compra-preco">${valorMoeda(x.preco, x.moeda)}${contaDaCompra()?.online ? `<small>saldo depois: ${inteiro(av.saldo - x.preco)}</small>` : ''}</div>
    </div>
    ${av.html}
    ${falta > 0 ? `<p class="caca-nota fica compra-retencao" id="compra-retencao" data-ate="${x.compravelEm}">Em retenção: libera em ${Math.ceil(falta / 1000)} s.</p>` : ''}
    <div class="compra-acoes"><button type="button" class="botao botao-claro compra-confirmar" id="compra-confirmar" data-tipo="anuncio"${av.bloqueia || falta > 0 ? ' disabled' : ''}>Comprar por ${inteiro(x.preco)} ${unidMoeda(x.moeda)}</button></div>
    <p class="caca-nota">Se o anúncio saiu ou mudou de preço, o jogo recusa e nada é cobrado.</p>`;
}

function blocoCompraLote() {
  const a = compraAtual;
  const moedaBt = (m, rot) => `<button type="button" data-compra-moeda="${m}" aria-pressed="${a.moeda === m}"${m === 'orb' && !compraCtx.gemas ? ' disabled title="Ligue em Preferências > Compras"' : ''}>${rot}</button>`;
  return `<div class="compra-palco">${icItem(a.itemId, 40)}<div class="compra-ficha"><b>${esc(a.nome)}</b><span>Junta os anúncios mais baratos e mostra o total antes.</span></div></div>
    ${a.preso || compraCotacao?.preso ? '<p class="conta-aviso">Pedra comprada fica presa na conta: não dá para anunciar de novo. Compre só o que for usar.</p>' : ''}
    <div class="compra-linha">
      <div class="caca-ordem" role="group" aria-label="Moeda da compra">${moedaBt('gold', 'Em ouro')}${moedaBt('orb', 'Em gemas')}</div>
      <label class="caca-campo">Quantas <input type="text" inputmode="numeric" class="campo-num" id="compra-qtd" value="${a.qtd ? inteiro(a.qtd) : ''}" placeholder="ex.: 100"></label>
      <span class="compra-atalhos">${[10, 100, 1000].map((n) => `<button type="button" class="botao-pequeno" data-compra-mais="${n}">+${inteiro(n)}</button>`).join('')}</span>
      <button type="button" class="botao botao-claro" id="compra-cotar">Ver o preço</button>
    </div>
    <div id="compra-cotacao">${compraCotacao ? cotacaoHtml(compraCotacao) : `${a.moeda === 'orb' && !compraCtx.gemas ? '<p class="conta-aviso">Compra em Gemas desligada. Para liberar: Preferências > Compras.</p>' : ''}<p class="caca-nota fica">Digite a quantidade e aperte Ver o preço.</p>`}</div>`;
}

function cotacaoHtml(c) {
  if (!c.qtd) return '<p class="conta-aviso">Nenhum anúncio disponível agora.</p>';
  const faixas = c.faixas.slice(0, 6).map((f) => `<li><b>${inteiro(f.qtd)}×</b> ${valorMoeda(f.preco, c.moeda)} <small>${f.anuncios === 1 ? '1 anúncio' : `${inteiro(f.anuncios)} anúncios`}</small></li>`).join('');
  const resto = c.faixas.slice(6);
  const restoHtml = resto.length ? `<li class="compra-resto">+ ${inteiro(resto.reduce((t, f) => t + f.qtd, 0))} em mais ${inteiro(resto.length)} preço(s), até ${inteiro(resto.at(-1).preco)}</li>` : '';
  const av = avisosDaCompra({ moeda: c.moeda, valor: c.total, vendedoresDaCasa: c.daCasa ?? [] });
  const media = c.total / c.qtd;
  return `<ul class="compra-faixas">${faixas}${restoHtml}</ul>
    ${c.qtd < c.pedido ? `<p class="caca-nota fica">${c.noTeto ? `Dá para comprar ${inteiro(c.qtd)} de uma vez. Compre o resto em seguida.` : `Só há ${inteiro(c.qtd)} à venda agora (você pediu ${inteiro(c.pedido)}).`}</p>` : ''}
    <div class="compra-total"><span>Total</span>${valorMoeda(c.total, c.moeda)}<small>média de ${media >= 100 ? inteiro(media) : media.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} por unidade${contaDaCompra()?.online ? ` · saldo depois: ${inteiro(av.saldo - c.total)}` : ''}</small></div>
    ${av.html}
    <p class="caca-nota">Paga até ${inteiro(c.precoMax)} por unidade. O preço vale por 1 min.</p>
    <div class="compra-acoes"><button type="button" class="botao botao-claro compra-confirmar" id="compra-confirmar" data-tipo="lote" data-seq="${c.seq}"${av.bloqueia ? ' disabled' : ''}>Comprar ${inteiro(c.qtd)} por ${inteiro(c.total)} ${unidMoeda(c.moeda)}</button></div>`;
}

// A cada segundo: contador da retenção e, a cada 3 s, o resultado das compras.
let compraTiques = 0;
async function tiqueDaCompra() {
  if (!compraDialogo.open) { clearInterval(compraTimer); return; }
  const r = $('compra-retencao');
  if (r) {
    const falta = Math.max(0, Number(r.dataset.ate) - Date.now());
    if (falta <= 0) desenharCompra();
    else r.textContent = `Em retenção: libera em ${Math.ceil(falta / 1000)} s.`;
  }
  if (++compraTiques % 3) return;
  const ctx = await window.hub.contextoDeCompras();
  if (!compraDialogo.open || !ctx?.ok) return;
  compraCtx = ctx;
  const h = $('compra-historico');
  if (h) h.innerHTML = historicoDeCompras(ctx.historico);
}

$('compra-corpo').addEventListener('click', async (e) => {
  const conta = e.target.closest('[data-compra-conta]');
  if (conta) { compraConta = conta.dataset.compraConta; compraCotacao = null; desenharCompra(); return; }
  const moeda = e.target.closest('[data-compra-moeda]');
  if (moeda) { compraAtual.moeda = moeda.dataset.compraMoeda; compraCotacao = null; compraAtual.qtd = window.lerInteiroDigitado($('compra-qtd')?.value) || null; desenharCompra(); return; }
  const mais = e.target.closest('[data-compra-mais]');
  if (mais) { const c = $('compra-qtd'); c.value = inteiro(Math.min(1_000_000, (window.lerInteiroDigitado(c.value) ?? 0) + Number(mais.dataset.compraMais))); return; }
  if (e.target.id === 'compra-cotar') {
    const qtd = window.lerInteiroDigitado($('compra-qtd').value);
    if (!(qtd > 0 && qtd <= 1_000_000)) { $('compra-status').textContent = 'Digite quantas você quer.'; return; }
    compraAtual.qtd = qtd;
    e.target.disabled = true;
    $('compra-status').textContent = 'Pedindo o preço ao jogo…';
    const r = await window.hub.cotarLote(compraConta, { itemId: compraAtual.itemId, moeda: compraAtual.moeda, qtd });
    if (r?.ok) { compraCotacao = r.cotacao; $('compra-status').textContent = 'Preço do jogo agora. Confira e confirme a compra.'; } else { compraCotacao = null; $('compra-status').textContent = `Sem preço: ${r?.motivo ?? 'erro'}`; }
    desenharCompra();
    return;
  }
  const b = e.target.closest('#compra-confirmar');
  if (!b || b.disabled) return;
  if (b.dataset.confirmar !== '1') {
    b.dataset.texto = b.textContent;
    b.dataset.confirmar = '1';
    b.textContent = 'Confirmar a compra';
    $('compra-status').textContent = `Clique de novo para comprar com ${compraConta}.`;
    setTimeout(() => { if (b.isConnected && b.dataset.confirmar === '1') { b.dataset.confirmar = ''; b.textContent = b.dataset.texto; } }, 6000);
    return;
  }
  b.disabled = true;
  b.textContent = 'Comprando…';
  const r = b.dataset.tipo === 'anuncio'
    ? await window.hub.comprarAnuncio(compraConta, compraAtual.anuncio.id)
    : await window.hub.comprarLote(compraConta, Number(b.dataset.seq));
  if (r?.ok) {
    compraCtx = r.contexto ?? compraCtx;
    compraCotacao = null;
    $('compra-status').textContent = 'Compra enviada ao jogo. Veja o resultado abaixo.';
  } else $('compra-status').textContent = `Não comprou: ${r?.motivo ?? 'erro'}`;
  desenharCompra();
});
$('compra-corpo').addEventListener('keydown', (e) => { if (e.target.id === 'compra-qtd' && e.key === 'Enter') $('compra-cotar')?.click(); });
$('compra-fechar').addEventListener('click', () => compraDialogo.close());
compraDialogo.addEventListener('close', () => { clearInterval(compraTimer); window.hub.sobreposicao(!!document.querySelector('dialog[open]')); });

// ---------- loja de ouro: comprar agora (na aba Poções e bolas) ----------
function desenharLoja(d) {
  const area = $('loja-area');
  if (!d?.ok) { area.innerHTML = ''; return; }
  const op = d.opcoes ?? { bolas: [], pocoes: [], revives: [] };
  const todas = [...op.pocoes, ...op.revives, ...op.bolas];
  const sel = todas.some((o) => `${o.kind}:${o.id}` === area.dataset.item) ? area.dataset.item : (todas[0] ? `${todas[0].kind}:${todas[0].id}` : '');
  area.dataset.item = sel;
  const grupo = (rotulo, lista) => (lista.length ? `<optgroup label="${rotulo}">${lista.map((o) => `<option value="${o.kind}:${o.id}"${`${o.kind}:${o.id}` === sel ? ' selected' : ''}>${esc(o.nome)} · ${inteiro(o.preco)}</option>`).join('')}</optgroup>` : '');
  area.opcoes = todas;
  area.ouro = d.ouro;
  area.innerHTML = `
    <h3 class="conta-sub" id="loja-titulo">Loja de ouro${dados?.contas?.length > 1 ? ` com ${esc(contaAtual)}` : ''}</h3>
    <div class="loja-linha">
      <select id="loja-item" class="reab-item" aria-label="Item da loja de ouro">${grupo('Poções', op.pocoes)}${grupo('Revives', op.revives)}${grupo('Pokébolas', op.bolas)}</select>
      <label class="caca-campo">Quantas <input type="text" inputmode="numeric" class="campo-num" id="loja-qtd" value="${esc(area.dataset.qtd || '1.000')}"></label>
      <span class="loja-custo" id="loja-custo" aria-live="polite"></span>
      <button type="button" class="botao botao-claro" id="loja-comprar"${todas.length ? '' : ' disabled'}>Comprar</button>
    </div>
    <p class="caca-nota fica" id="loja-status">${!d.online ? 'Conecte a conta para comprar.' : d.parado ? 'Parar tudo está ligado: nada é comprado.' : ''}</p>
    <p class="caca-nota">Até 9.999 por vez, só ouro. Fora do limite do Reabastecer.</p>`;
  custoDaLoja();
}
function custoDaLoja() {
  const area = $('loja-area');
  const o = (area.opcoes ?? []).find((x) => `${x.kind}:${x.id}` === $('loja-item')?.value);
  const qtd = window.lerInteiroDigitado($('loja-qtd')?.value) ?? 0;
  const el = $('loja-custo');
  if (!el) return;
  if (!o || !(qtd > 0)) { el.textContent = ''; return; }
  const custo = o.preco * qtd;
  el.innerHTML = `${icMoeda('gold')}<b>${inteiro(custo)}</b> <small>de ouro · fica ${inteiro((area.ouro ?? 0) - custo)}</small>`;
  el.classList.toggle('risco-alto', custo > (area.ouro ?? 0));
}
$('loja-area').addEventListener('input', (e) => {
  if (e.target.id === 'loja-qtd') $('loja-area').dataset.qtd = e.target.value;
  if (e.target.id === 'loja-item') $('loja-area').dataset.item = e.target.value;
  // Mudou o item ou a quantidade depois de Comprar: o Confirmar era de outro pedido.
  const b = $('loja-comprar');
  if (b?.dataset.confirmar === '1') { b.dataset.confirmar = ''; b.textContent = 'Comprar'; $('loja-status').textContent = ''; }
  custoDaLoja();
});
$('loja-area').addEventListener('click', async (e) => {
  const b = e.target.closest('#loja-comprar');
  if (!b || b.disabled) return;
  const [kind, id] = String($('loja-item').value).split(':');
  const qtd = window.lerInteiroDigitado($('loja-qtd').value);
  const o = ($('loja-area').opcoes ?? []).find((x) => x.kind === kind && x.id === Number(id));
  if (!o || !(qtd >= 1 && qtd <= 9999)) { $('loja-status').textContent = 'Escolha o item e de 1 a 9.999 unidades.'; return; }
  if (b.dataset.confirmar !== '1') {
    b.dataset.confirmar = '1';
    b.textContent = 'Confirmar';
    $('loja-status').textContent = `Clique em Confirmar para comprar ${inteiro(qtd)} ${o.nome} por ${inteiro(o.preco * qtd)} de ouro.`;
    setTimeout(() => { if (b.isConnected && b.dataset.confirmar === '1') { b.dataset.confirmar = ''; b.textContent = 'Comprar'; } }, 6000);
    return;
  }
  b.disabled = true;
  b.textContent = 'Comprando…';
  const r = await window.hub.comprarNaLoja(contaAtual, { kind, id: Number(id), qtd });
  if (r?.ok) { await desenharReab(); $('loja-status').textContent = `Compra enviada: ${inteiro(qtd)} ${o.nome}.`; } else { b.disabled = false; b.dataset.confirmar = ''; b.textContent = 'Comprar'; $('loja-status').textContent = `Não comprou: ${r?.motivo ?? 'erro'}`; }
});

// ---------- diamantes do Discord (aba Discord da conta) ----------
async function desenharDiscord() {
  const area = $('discord-area');
  if (!contaAtual) return;
  const d = await window.hub.lerResgates(contaAtual);
  if (!d?.ok) { area.innerHTML = `<div class="caca-estado">${esc(d?.erro ?? 'Sem dados.')}</div>`; return; }
  const lista = (d.registros ?? []).map((r) => `<li class="discord-${esc(r.estado)}"><span class="atividade-hora">${esc(quandoFoi(r.em))}</span>${r.codigo ? `<code translate="no">${esc(r.codigo)}</code>` : ''}<span>${esc(r.texto)}</span>${r.diamantes ? `<b class="risco-ok">+${inteiro(r.diamantes)} diamantes</b>` : ''}</li>`).join('');
  const status = $('discord-status')?.textContent ?? '';
  area.innerHTML = `
    <h3 class="conta-sub" id="discord-titulo">Diamantes do Discord${dados?.contas?.length > 1 ? ` em ${esc(contaAtual)}` : ''}</h3>
    <div class="caca-resumo">
      <div><span class="rotulo">Diamantes na conta</span><b>${inteiro(d.diamantes)}</b><span class="rotulo">o hub nunca gasta</span></div>
      <div><span class="rotulo">Do Discord em 30 dias</span><b>${inteiro(d.diamantes30d)}</b><span class="rotulo"></span></div>
      <div><span class="rotulo">Tag IDLE</span><b>${d.situacao ? esc(d.situacao.texto) : '—'}</b><span class="rotulo">${d.situacao ? `aviso do jogo ${esc(quandoFoi(d.situacao.em))}` : 'sem aviso ainda'}</span></div>
    </div>
    <ol class="discord-passos">
      <li>No canal <b>#reedem-codes</b>, aperte <b>Resgatar Recompensa de TAG</b> (convites: <b>de Referral</b>) e copie o código.</li>
      <li>Cole aqui e aperte Resgatar.</li>
      <li>${d.presa ? 'Esta conta já está presa a um Discord: só os códigos dele valem aqui.' : '<b>Atenção:</b> o primeiro código prende esta conta ao Discord dele para sempre. O hub pede a sua confirmação antes.'}</li>
    </ol>
    <div class="discord-linha">
      <button type="button" class="botao" id="discord-abrir">Abrir o Discord do PokeIdle</button>
      <input type="text" id="discord-codigo" maxlength="14" placeholder="Código de 10 letras" autocomplete="off" spellcheck="false" translate="no" aria-label="Código do Discord">
      <button type="button" class="botao botao-claro" id="discord-resgatar"${d.online && !d.pendente ? '' : ' disabled'}>Resgatar</button>
    </div>
    <p class="caca-nota fica" id="discord-status" role="status">${!d.online ? 'Conecte a conta. Com o jogo aberto, use /resgatar no chat.' : d.pendente ? 'Esperando a resposta do jogo para o último código.' : esc(status)}</p>
    <h3 class="conta-sub">O que aconteceu</h3>
    ${lista ? `<ol class="discord-lista">${lista}</ol>` : '<p class="caca-nota fica">Nada ainda.</p>'}
    <p class="caca-nota">Cada conta tem um Discord só, com mais de 1 ano. Cada código vale uma vez.</p>`;
}
$('discord-area').addEventListener('click', async (e) => {
  if (e.target.id === 'discord-abrir') { window.hub.abrirDiscordDoJogo(); return; }
  if (e.target.id !== 'discord-resgatar' || e.target.disabled) return;
  const campo = $('discord-codigo');
  const codigo = String(campo.value ?? '').trim();
  if (!codigo) { $('discord-status').textContent = 'Cole o código do #reedem-codes.'; return; }
  e.target.disabled = true;
  const confirmado = e.target.dataset.confirmar === contaAtual;
  $('discord-status').textContent = 'Enviando o código ao jogo…';
  const r = await window.hub.resgatarCodigo(contaAtual, codigo, { confirmado });
  // Primeiro código da conta: ela fica presa ao Discord dele para sempre. O segundo clique confirma.
  if (r?.precisaConfirmar) { e.target.disabled = false; e.target.dataset.confirmar = contaAtual; e.target.textContent = 'Confirmar e resgatar'; $('discord-status').textContent = r.motivo; return; }
  delete e.target.dataset.confirmar;
  e.target.textContent = 'Resgatar';
  if (r?.ok === false && r.motivo) { e.target.disabled = false; $('discord-status').textContent = `Não enviou: ${r.motivo}`; return; }
  campo.value = '';
  await desenharDiscord();
  $('discord-status').textContent = 'Código enviado. A resposta do jogo aparece na lista em instantes.';
});
$('discord-area').addEventListener('keydown', (e) => { if (e.target.id === 'discord-codigo' && e.key === 'Enter') $('discord-resgatar')?.click(); });

// ---------- aviso do mercado → compra já preenchida ----------
async function abrirCompraDoAviso(alvo) {
  const [, tipo, id, moeda] = alvo.split(':');
  if (tipo === 'item') {
    await abrirMercado('itens');
    const nome = mercadoDados?.catalogo?.find((c) => c.itemId === Number(id))?.nome ?? mercadoDados?.observados?.find((o) => o.itemId === Number(id))?.nome ?? `Item ${id}`;
    const preso = !!mercadoDados?.observados?.find((o) => o.itemId === Number(id))?.preso || !!mercadoDados?.avaliados?.find((o) => o.itemId === Number(id))?.preso;
    return abrirCompra({ tipo: 'lote', itemId: Number(id), nome, moeda: moeda === 'orb' ? 'orb' : 'gold', preso });
  }
  if (tipo === 'pk') {
    await abrirMercado('pokemon');
    const x = (mercadoDados?.potencial?.melhores ?? []).find((a) => String(a.id) === String(id));
    if (x) return abrirCompra({ tipo: 'anuncio', anuncio: x });
    $('mercado-status').textContent = 'Esse anúncio saiu da lista. Aperte Ler agora.';
  }
}

// ---------- finanças: extrato, lucro realizado e as contas lado a lado ----------
const financasDialogo = $('financas');
let financasAba = 'extrato';
let financasDias = 30;
let financasDados = null;
const MOEDA_NOME = { ouro: 'Ouro', gemas: 'Gemas', diamantes: 'Diamantes' };
const valorFin = (v, m) => `<span class="${v > 0 ? 'risco-ok' : v < 0 ? 'fin-saida' : ''}">${v > 0 ? '+' : v < 0 ? '−' : ''}${inteiro(Math.abs(v))}</span> <small class="unid">${m === 'ouro' ? 'ouro' : m}</small>`;
const dataCurta = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

async function abrirFinancas(aba = null) {
  if (aba && ['extrato', 'lucro', 'comparar'].includes(aba)) financasAba = aba;
  if (!financasDialogo.open) { window.hub.sobreposicao(true); financasDialogo.showModal(); }
  const sel = $('financas-conta');
  const atual = sel.value;
  sel.innerHTML = `<option value="">Todas</option>${(dados?.contas ?? []).map((c) => `<option value="${esc(c.nick)}" translate="no">${esc(c.nick)}</option>`).join('')}`;
  sel.value = (dados?.contas ?? []).some((c) => c.nick === atual) ? atual : '';
  await carregarFinancas();
}
async function carregarFinancas() {
  for (const b of document.querySelectorAll('#financas-abas [data-fin-aba]')) { const sim = b.dataset.finAba === financasAba; b.setAttribute('aria-selected', String(sim)); b.tabIndex = sim ? 0 : -1; }
  for (const b of document.querySelectorAll('#financas-periodo [data-dias]')) b.setAttribute('aria-pressed', String(Number(b.dataset.dias) === financasDias));
  $('financas-conta').closest('label').hidden = financasAba === 'comparar';
  $('financas-status').textContent = '';
  financasDados = financasAba === 'comparar' ? await window.hub.comparativo(financasDias) : await window.hub.extrato($('financas-conta').value || null, financasDias);
  desenharFinancas();
}
function desenharFinancas() {
  const r = financasDados;
  const corpo = $('financas-corpo');
  if (!r?.ok) { corpo.innerHTML = `<div class="caca-estado">${esc(r?.erro ?? 'Sem dados.')}</div>`; return; }
  corpo.innerHTML = financasAba === 'comparar' ? htmlComparativo(r) : financasAba === 'lucro' ? htmlLucro(r) : htmlExtrato(r);
  aplicarMedidas(corpo);
  corpo.querySelectorAll('table.caca-tabela').forEach((t, i) => ligarTabela(t, `financas:${financasAba}:${i}`, { chips: [] }));
}
function graficoDoExtrato(dias) {
  const max = Math.max(1, ...dias.map((d) => Math.max(d.entradas, d.saidas)));
  const w = 100 / dias.length;
  const barras = dias.map((d, i) => {
    const he = (d.entradas / max) * 100;
    const hs = (d.saidas / max) * 100;
    const dia = `${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)}`;
    return `<rect class="fin-entra" x="${(i * w + w * 0.1).toFixed(2)}" y="${(100 - he).toFixed(2)}" width="${(w * 0.38).toFixed(2)}" height="${Math.max(he, d.entradas ? 0.8 : 0).toFixed(2)}" rx="0.5"><title>${dia}: entrou ${inteiro(d.entradas)} de ouro</title></rect>`
      + `<rect class="fin-sai" x="${(i * w + w * 0.52).toFixed(2)}" y="${(100 - hs).toFixed(2)}" width="${(w * 0.38).toFixed(2)}" height="${Math.max(hs, d.saidas ? 0.8 : 0).toFixed(2)}" rx="0.5"><title>${dia}: saiu ${inteiro(d.saidas)} de ouro</title></rect>`;
  }).join('');
  const marcas = [0, Math.floor((dias.length - 1) / 2), dias.length - 1].map((i) => `<span data-esquerda="${((i + 0.5) * w).toFixed(2)}">${dias[i].dia.slice(8, 10)}/${dias[i].dia.slice(5, 7)}</span>`).join('');
  return `<div class="pontos-grafico fin-grafico"><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Ouro que entrou e que saiu por dia">${barras}</svg><div class="pontos-eixo">${marcas}</div></div>
    <p class="fin-legenda"><span class="fin-entra-cor"></span>entrou <span class="fin-sai-cor"></span>saiu (ouro, por dia)</p>`;
}
function htmlExtrato(r) {
  const cartao = (m) => {
    const p = r.porMoeda[m];
    return `<div><span class="rotulo">${MOEDA_NOME[m]}</span><b class="${p.saldo < 0 ? 'fin-saida' : ''}">${p.saldo > 0 ? '+' : p.saldo < 0 ? '−' : ''}${compacto(Math.abs(p.saldo))}</b><span class="rotulo">entrou ${compacto(p.entradas)} · saiu ${compacto(p.saidas)}</span></div>`;
  };
  const cats = r.porCategoria.map((c) => `<tr><td>${esc(c.nome)}</td><td>${esc(MOEDA_NOME[c.moeda])}</td><td class="n" data-v="${c.total}">${valorFin(c.total, c.moeda)}</td><td class="n">${inteiro(c.n)}</td></tr>`);
  const lanc = r.lancamentos.map((l) => `<tr><td data-v="${l.em}">${esc(dataCurta(l.em))}</td><td translate="no">${esc(l.nick)}</td><td>${esc(r.porCategoria.find((c) => c.cat === l.cat)?.nome ?? l.cat)}</td><td class="quebra">${esc(l.desc)}</td><td class="n" data-v="${l.valor}">${valorFin(l.valor, l.moeda)}</td></tr>`);
  return `<div class="caca-resumo">${['ouro', 'gemas', 'diamantes'].map(cartao).join('')}<div><span class="rotulo">Ouro por dia</span><b>${r.mediaOuroPorDia != null ? `${r.mediaOuroPorDia >= 0 ? '+' : '−'}${compacto(Math.abs(r.mediaOuroPorDia))}` : '—'}</b><span class="rotulo">${inteiro(r.diasComMovimento)} de ${inteiro(r.dias)} dias</span></div></div>
    ${graficoDoExtrato(r.porDia)}
    <h3 class="conta-sub">Por categoria</h3>
    ${tabela(['Categoria', 'Moeda', { t: 'Total', n: true }, { t: 'Lançamentos', n: true }], cats, 'Nada registrado no período.')}
    <h3 class="conta-sub">Lançamentos</h3>
    ${tabela(['Quando', 'Conta', 'Categoria', 'Descrição', { t: 'Valor', n: true }], lanc, 'Nenhum lançamento no período.')}
    <p class="caca-nota">Só o que o hub vê. O que você faz na tela do jogo fica fora.</p>`;
}
function htmlLucro(r) {
  const l = r.lucro ?? { pares: [], totais: { ouro: 0, gemas: 0 }, semLigar: [] };
  const pares = l.pares.map((p) => `<tr><td class="quebra"><b>${esc(p.desc)}</b><small>comprado: ${esc(p.compraDesc)}</small></td><td translate="no">${esc(p.nick)}</td><td data-v="${p.compradoEm}">${esc(dataCurta(p.compradoEm))}</td><td class="n" data-v="${p.custo}">${inteiro(p.custo)} <small class="unid">${p.moedaCompra}</small></td><td data-v="${p.vendidoEm}">${esc(dataCurta(p.vendidoEm))}</td><td class="n" data-v="${p.recebido}">${inteiro(p.recebido)} <small class="unid">${p.moedaVenda}</small></td><td class="n" data-v="${p.lucro ?? -1e18}">${p.lucro != null ? valorFin(p.lucro, p.moedaVenda) : '<span class="contagem-mini" title="Comprou numa moeda e vendeu na outra: sem lucro numa moeda só.">moedas diferentes</span>'}</td><td class="n">${inteiro(p.dias)}</td><td><button type="button" class="botao-pequeno" data-desligar="${p.vendaId}" title="Desfazer a ligação desta venda com a compra">Desligar</button></td></tr>`);
  const soltas = l.semLigar.map((v) => `<li><span class="atividade-hora">${esc(dataCurta(v.em))}</span><span translate="no">${esc(v.nick)}</span><b>${esc(v.desc)}</b><span>${valorFin(v.valor, v.moeda)}</span>
      <select data-ligar="${v.id}" aria-label="Compra de onde veio ${esc(v.desc)}"><option value="">De qual compra veio?</option>${v.opcoes.map((o) => `<option value="${o.id}">${esc(dataCurta(o.em))} · ${esc(o.desc)} · ${inteiro(Math.abs(o.valor))} ${o.moeda}${o.mesmoNome ? ' (mesmo nome)' : ''}</option>`).join('')}<option value="0">Não veio de compra feita pelo hub</option></select></li>`).join('');
  return `<div class="caca-resumo">
      <div><span class="rotulo">Lucro em ouro</span><b class="${l.totais.ouro < 0 ? 'fin-saida' : ''}">${l.totais.ouro >= 0 ? '+' : '−'}${compacto(Math.abs(l.totais.ouro))}</b><span class="rotulo">sem a taxa</span></div>
      <div><span class="rotulo">Lucro em gemas</span><b class="${l.totais.gemas < 0 ? 'fin-saida' : ''}">${l.totais.gemas >= 0 ? '+' : '−'}${compacto(Math.abs(l.totais.gemas))}</b><span class="rotulo">sem a taxa</span></div>
      <div><span class="rotulo">Revendas</span><b>${inteiro(l.pares.length)}</b><span class="rotulo">no período</span></div>
      <div><span class="rotulo">Vendas sem ligar</span><b>${inteiro(l.semLigar.length)}</b><span class="rotulo"></span></div>
    </div>
    ${soltas ? `<h3 class="conta-sub">Vendas para ligar</h3><ol class="fin-soltas">${soltas}</ol>` : ''}
    <h3 class="conta-sub">Compras revendidas</h3>
    ${tabela(['Vendido', 'Conta', 'Comprado em', { t: 'Custo', n: true }, 'Vendido em', { t: 'Recebido', n: true }, { t: 'Lucro', n: true }, { t: 'Dias', n: true }, ''], pares, 'Nenhuma venda ligada a uma compra no período.')}
    <p class="caca-nota">Lucro: o recebido na venda (sem a taxa) menos o pago na compra pelo hub.</p><p class="caca-nota">Se o hub não souber a compra, escolha acima.</p>`;
}
function htmlComparativo(r) {
  const linhas = r.contas.map((c) => `<tr${c.principal ? ' class="atual"' : ''}><td class="hunt"><b translate="no">${esc(c.nick)}</b>${c.principal ? ' <span class="contagem-mini">principal</span>' : ''}</td>
      <td class="n" data-v="${c.horas}">${duracao(c.horas) ?? '0 min'}</td>
      <td class="n" data-v="${c.totais.xpTr}">${compacto(c.totais.xpTr)}</td><td class="n" data-v="${c.xpH ?? -1}">${c.xpH != null ? compacto(c.xpH) : '—'}</td>
      <td class="n" data-v="${c.totais.ouro}">${compacto(c.totais.ouro)}</td><td class="n" data-v="${c.ouroH ?? -1}">${c.ouroH != null ? compacto(c.ouroH) : '—'}</td>
      <td class="n" data-v="${c.vendasOuro}">${compacto(c.vendasOuro)}</td><td class="n" data-v="${c.gastoOuro}">${compacto(c.gastoOuro)}</td>
      <td class="n" data-v="${c.resultadoOuro}">${valorFin(c.resultadoOuro, 'ouro')}</td>
      <td class="n" data-v="${c.totais.capturas}">${inteiro(c.totais.capturas)}</td><td class="n" data-v="${c.totais.shinies}">${inteiro(c.totais.shinies)}</td>
      <td class="n" data-v="${c.quedas}">${inteiro(c.quedas)}</td></tr>`);
  return `${tabela(['Conta', { t: 'Online', n: true }, { t: 'XP treinador', n: true }, { t: 'XP/h', n: true, cede: true }, { t: 'Ouro da caça', n: true }, { t: 'Ouro/h', n: true, cede: true }, { t: 'Vendas', n: true, cede: true }, { t: 'Gasto', n: true, cede: true }, { t: 'Resultado (ouro)', n: true }, { t: 'Capturas', n: true }, { t: 'Shiny', n: true }, { t: 'Quedas', n: true }], linhas, 'Nenhuma conta no hub.')}
    <p class="caca-nota">Por hora: só o tempo online pelo hub. Resultado: entradas menos saídas de ouro.</p>`;
}
$('financas-abas').addEventListener('click', (e) => { const b = e.target.closest('[data-fin-aba]'); if (b) { financasAba = b.dataset.finAba; carregarFinancas(); } });
$('financas-periodo').addEventListener('click', (e) => { const b = e.target.closest('[data-dias]'); if (b) { financasDias = Number(b.dataset.dias); carregarFinancas(); } });
$('financas-conta').addEventListener('change', carregarFinancas);
$('financas-corpo').addEventListener('change', async (e) => {
  const s = e.target.closest('[data-ligar]');
  if (!s || s.value === '') return;
  const r = await window.hub.ligarVenda(Number(s.dataset.ligar), Number(s.value));
  const msg = r?.ok ? (Number(s.value) ? 'Venda ligada à compra.' : 'Marcado: não veio de compra feita pelo hub.') : 'Não deu para ligar.';
  await carregarFinancas();
  $('financas-status').textContent = msg;
});
$('financas-corpo').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-desligar]');
  if (!b) return;
  await window.hub.ligarVenda(Number(b.dataset.desligar), 0);
  await carregarFinancas();
  $('financas-status').textContent = 'Ligação desfeita: a venda ficou como "não veio de compra do hub".';
});
$('financas-fechar').addEventListener('click', () => financasDialogo.close());
financasDialogo.addEventListener('close', () => window.hub.sobreposicao(!!document.querySelector('dialog[open]')));

// ---------- preços dos pokémon: precificar os seus, tendências e simulador de anúncio ----------
// O hub só calcula: anunciar é sempre você, no jogo.
const precosDialogo = $('precos');
let precosAba = 'meus';
let precosMoeda = 'gold';
let precosDados = null;
let precosBusca = '';
let simEstado = { tipo: 'pokemon', moeda: 'gold', preco: '', qtd: 1, dias: 7, receber: '' };
let simTimer = null;
const NOME_MOEDA_PR = { gold: 'ouro', orb: 'gemas' };
const PAPEL_PR = { ativo: 'caçando', equipe: 'na equipe', colecao: 'na Coleção (destrave no jogo para anunciar)' };
async function abrirPrecos(aba = null) {
  if (aba && ['meus', 'tendencias', 'simular'].includes(aba)) precosAba = aba;
  if (!precosDialogo.open) { window.hub.sobreposicao(true); precosDialogo.showModal(); }
  const sel = $('precos-conta');
  const atual = sel.value;
  const contas = dados?.contas ?? [];
  sel.innerHTML = contas.map((c) => `<option value="${esc(c.nick)}" translate="no">${esc(c.nick)}</option>`).join('');
  sel.value = contas.some((c) => c.nick === atual) ? atual : (contas.find((c) => c.principal)?.nick ?? contas[0]?.nick ?? '');
  await carregarPrecos();
}
async function carregarPrecos() {
  for (const b of document.querySelectorAll('#precos-abas [data-pr-aba]')) { const sim = b.dataset.prAba === precosAba; b.setAttribute('aria-selected', String(sim)); b.tabIndex = sim ? 0 : -1; }
  for (const b of document.querySelectorAll('#precos-moeda [data-moeda]')) b.setAttribute('aria-pressed', String(b.dataset.moeda === precosMoeda));
  $('precos-conta-campo').hidden = precosAba !== 'meus';
  $('precos-moeda').hidden = precosAba !== 'tendencias';
  $('precos-status').textContent = '';
  if (precosAba === 'simular') { precosDados = null; desenharSimulador(); return; }
  precosDados = precosAba === 'meus' ? await window.hub.precosMeus($('precos-conta').value || null) : await window.hub.precosTendencias(precosMoeda);
  desenharPrecos();
}
function desenharPrecos() {
  const r = precosDados;
  const corpo = $('precos-corpo');
  if (!r?.ok) { corpo.innerHTML = `<div class="caca-estado">${esc(r?.erro ?? 'Sem dados.')}</div>`; return; }
  corpo.innerHTML = precosAba === 'meus' ? htmlMeusPrecos(r) : htmlTendencias(r);
  aplicarMedidas(corpo);
  corpo.querySelectorAll('table.caca-tabela').forEach((t, i) => ligarTabela(t, `precos:${precosAba}:${i}`, { chips: [] }));
}
const situacaoDoPreco = (l, monitor) => (l.precoLido ? 'sem vendas parecidas'
  : !monitor ? 'ligue o monitor do Mercado'
    : l.filaPos === 0 ? 'lendo agora' : l.filaPos ? `na fila (${l.filaPos}º)` : 'na fila');
function celulaSugerida(b, moeda, l, monitor) {
  if (!b?.sugestao) return `<td class="n" data-v="-1"><small class="espera">${esc(b === null && l.precoLido && moeda === 'orb' && l.gold ? 'sem vendas em gemas' : situacaoDoPreco(l, monitor))}</small></td>`;
  const s = b.sugestao;
  const titulo = `Venda rápida: ${inteiro(s.rapido.preco)} · Sugerido: ${inteiro(s.sugerido.preco)} · Mais alto: ${inteiro(s.alto.preco)} (${NOME_MOEDA_PR[moeda]}). Você recebe, sem a taxa do jogo: ${inteiro(s.sugerido.liquido)}.`;
  return `<td class="n pr-sug" data-v="${s.sugerido.preco}" title="${esc(titulo)}"><b>${compacto(s.sugerido.preco)}</b>${s.poucas ? ' <span class="contagem-mini" title="Menos de 5 vendas de nota parecida: o preço é só uma referência.">poucas</span>' : ''}
    <small>${compacto(s.rapido.preco)} – ${compacto(s.alto.preco)}</small>${b.comExtras != null ? `<small class="pr-extras" title="O valor das vendas mais o preço do disco de cada golpe extra no Mercado.">com os discos: ${compacto(b.comExtras)}</small>` : ''}</td>`;
}
function htmlMeusPrecos(r) {
  const seloExtras = (x) => `${x.zmove ? ` <span class="selo-variante pr-zmove" title="Este pokémon tem Z-Move ${esc(x.zmove)}">Z-Move ${esc(x.zmove)}</span>` : ''}${x.aoe ? ' <span class="selo-variante pr-aoe" title="Este pokémon tem golpe em área (AoE)">AoE</span>' : ''}`;
  const linhas = r.linhas.map((l) => `<tr${l.papel === 'ativo' ? ' class="atual"' : ''}>
      <td class="hunt">${icPk([...(l.looktypes ?? []), ltDoNome(l.nome)], 26)}<b>${esc(l.nome)}</b>${l.shiny ? ` <span class="marca-shiny">${icShiny()} shiny</span>` : ''}${seloExtras(l.extras ?? {})}
        <small>${l.papel ? esc(PAPEL_PR[l.papel]) : ''}${l.evolucao ? `${l.papel ? ' · ' : ''}<span class="risco-ok" title="Lucro de ${l.evolucao.tipo === 'mega' ? 'fazer Mega' : 'evoluir'} e vender, já descontada a pedra">${l.evolucao.tipo === 'mega' ? 'Mega' : 'evoluir'} para ${esc(l.evolucao.nome)}: +${compacto(l.evolucao.lucro)}</span>` : ''}</small></td>
      <td class="n" data-v="${l.nivel ?? 0}">${inteiro(l.nivel)}</td>
      <td class="n" data-v="${l.nota}">${dec(l.nota)}</td>
      ${celulaSugerida(l.gold, 'gold', l, r.monitor)}
      ${celulaSugerida(l.orb, 'orb', l, r.monitor)}
      <td class="n" data-v="${l.raridade?.topPct ?? 999}">${l.raridade ? `top ${inteiro(l.raridade.topPct)}%` : '—'}</td>
      <td class="n" data-v="${l.vendas}">${inteiro(l.vendas)}</td>
      <td>${l.gold?.sugestao || l.orb?.sugestao ? `<button type="button" class="botao-pequeno" data-simular="${l.id}" title="Abrir o simulador com o preço sugerido">Simular</button>` : ''}</td></tr>`);
  const total = r.linhas.reduce((t, l) => t + (l.gold?.sugestao?.sugerido.preco ?? 0), 0);
  const comPreco = r.linhas.filter((l) => l.gold?.sugestao || l.orb?.sugestao).length;
  const f = r.fora ?? {};
  const foraTxt = [f.nivel ? `${inteiro(f.nivel)} abaixo do nível 50` : null, f.nota ? `${inteiro(f.nota)} com nota abaixo de 3,5` : null, f.lendario ? `${inteiro(f.lendario)} lendário ou mítico (sem nota)` : null, f.inicial ? `${inteiro(f.inicial)} inicial` : null].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join(' · ');
  return `<div class="caca-resumo">
      <div><span class="rotulo">Podem ir ao Mercado</span><b>${inteiro(r.total)}</b><span class="rotulo">nível 50+ e nota 3,5+</span></div>
      <div><span class="rotulo">Com preço</span><b>${inteiro(comPreco)}</b><span class="rotulo">${r.monitor ? (r.fila ? `${inteiro(r.fila)} na fila` : '') : 'ligue o monitor do Mercado'}</span></div>
      <div><span class="rotulo">Soma dos sugeridos</span><b>${compacto(total)}</b><span class="rotulo">em ouro, antes da taxa</span></div>
    </div>
    ${tabela(['Pokémon', { t: 'Nível', n: true }, { t: 'Nota', n: true }, { t: 'Sugerido em ouro', n: true }, { t: 'Sugerido em gemas', n: true }, { t: 'Raridade', n: true, cede: true }, { t: 'Vendas lidas', n: true, cede: true }, ''], linhas, 'Nenhum pokémon com nível 50+ e nota 3,5+.')}
    ${foraTxt ? `<p class="caca-nota pr-fora"><span>Fora da lista:</span> ${foraTxt}${r.total > r.mostrados ? ` <span>Mostrando os ${inteiro(r.mostrados)} de maior nota.</span>` : ''}</p>` : ''}
    <p class="caca-nota">Sugerido: mediana das vendas de 30 dias, com a faixa típica embaixo.</p><p class="caca-nota">Passe o mouse no preço para ver sem a taxa.</p>
    <p class="caca-nota">"Com os discos": o sugerido mais os discos de cada golpe extra. Use como teto.</p>`;
}
function graficoSemanas(semanas, moeda) {
  const vals = semanas.map((s) => s.preco).filter((v) => v > 0);
  if (vals.length < 2) return '<small class="espera">—</small>';
  const max = Math.max(...vals);
  const min = Math.min(...vals);
  const y = (v) => (max === min ? 10 : 18 - ((v - min) / (max - min)) * 16).toFixed(1);
  const pts = semanas.map((s, i) => (s.preco > 0 ? `${(4 + i * 20).toFixed(0)},${y(s.preco)}` : null)).filter(Boolean).join(' ');
  const titulo = `Preço típico por semana (${NOME_MOEDA_PR[moeda]}), da mais antiga para a mais nova: ${semanas.map((s) => (s.preco ? inteiro(s.preco) : '—')).join('; ')}`;
  return `<svg class="pr-semanas" viewBox="0 0 68 20" role="img" aria-label="${esc(titulo)}"><title>${esc(titulo)}</title><polyline points="${pts}"/>${semanas.map((s, i) => (s.preco > 0 ? `<circle cx="${4 + i * 20}" cy="${y(s.preco)}" r="1.8"/>` : '')).join('')}</svg>`;
}
function textoTendencia(t) {
  if (t.poucas || t.variacao == null) return '<span class="contagem-mini" title="Menos de 3 vendas em uma das duas janelas.">poucas vendas</span>';
  const v = t.variacao;
  const cls = v >= 3 ? 'risco-ok' : v <= -3 ? 'fin-saida' : '';
  const seta = v >= 3 ? '▲' : v <= -3 ? '▼' : '=';
  const janela = t.janela === '7d' ? 'últimos 7 dias contra os dias antes' : 'metade mais recente das vendas lidas contra a mais antiga';
  return `<span class="${cls}" title="Pokémon de nota parecida: ${janela} (${inteiro(t.recentes)} e ${inteiro(t.anteriores)} vendas)">${seta} ${v > 0 ? '+' : v < 0 ? '−' : ''}${dec(Math.abs(v), 1)}%</span>`;
}
function htmlTendencias(r) {
  const busca = precosBusca.trim().toLowerCase();
  const lista = r.linhas.filter((l) => !busca || l.nome.toLowerCase().includes(busca));
  const linhas = lista.map((l) => `<tr>
      <td class="hunt">${icPk([...(l.looktypes ?? []), ltDoNome(l.nome)], 24)}<b>${esc(l.nome)}</b>${l.shiny ? ` <span class="marca-shiny">${icShiny()} shiny</span>` : ''}${l.cortada ? '<small title="Espécie muito vendida: o hub lê as vendas mais recentes, não os 30 dias inteiros.">vendas mais recentes</small>' : ''}</td>
      <td class="n" data-v="${l.vendas}">${inteiro(l.vendas)}</td>
      <td class="n" data-v="${l.porDia ?? 0}">${l.porDia != null ? dec(l.porDia, 1) : '—'}</td>
      <td class="n" data-v="${l.tipico ?? 0}">${compacto(l.tipico)}</td>
      <td class="n" data-v="${l.variacao ?? -1e9}">${textoTendencia(l)}</td>
      <td>${graficoSemanas(l.semanas, r.moeda)}</td>
      <td data-v="${l.lidoEm ?? 0}"><small>${l.lidoEm ? esc(dataCurta(l.lidoEm)) : '—'}</small></td></tr>`);
  return `<div class="pr-filtros"><label class="caca-campo">Espécie <input type="search" id="precos-busca" value="${esc(precosBusca)}" placeholder="Procurar pelo nome" autocomplete="off"></label></div>
    ${tabela(['Espécie', { t: 'Vendas', n: true }, { t: 'Por dia', n: true }, { t: `Preço típico (${NOME_MOEDA_PR[r.moeda]})`, n: true }, { t: 'Tendência', n: true }, 'Semanas', 'Lido em'], linhas, busca ? 'Nenhuma espécie com esse nome.' : `Nenhuma venda em ${NOME_MOEDA_PR[r.moeda]} lida ainda.${r.monitor ? '' : ' Ligue o monitor do Mercado.'}`)}
    <p class="caca-nota">Vendas reais de 30 dias das ${inteiro(r.especiesLidas)} espécies já lidas.</p><p class="caca-nota">Tendência: últimos 7 dias contra os anteriores.</p>`;
}
// ---------- simulador de anúncio ----------
function desenharSimulador() {
  const s = simEstado;
  const corpo = $('precos-corpo');
  const pk = s.tipo === 'pokemon';
  corpo.innerHTML = `<div class="sim-grade">
    <form class="sim-form" id="sim-form" novalidate>
      <div class="caca-ordem" role="group" aria-label="O que vai anunciar" id="sim-tipo"><button type="button" data-tipo="pokemon" aria-pressed="${pk}">Pokémon</button><button type="button" data-tipo="item" aria-pressed="${!pk}">Item</button></div>
      <div class="caca-ordem" role="group" aria-label="Moeda" id="sim-moeda"><button type="button" data-sm="gold" aria-pressed="${s.moeda === 'gold'}">Ouro</button><button type="button" data-sm="orb" aria-pressed="${s.moeda === 'orb'}">Gemas</button></div>
      <label class="caca-campo">${pk ? 'Preço do anúncio' : 'Preço de cada unidade'} <input type="text" inputmode="numeric" class="campo-num" id="sim-preco" value="${esc(s.preco)}" placeholder="ex.: 1.000.000"></label>
      ${pk ? `<label class="caca-campo">Dias do anúncio <input type="number" id="sim-dias" min="1" max="30" step="1" value="${esc(s.dias)}"></label>` : `<label class="caca-campo">Quantidade <input type="text" inputmode="numeric" class="campo-num" id="sim-qtd" value="${esc(s.qtd)}"></label>`}
      <label class="caca-campo">Quero receber <input type="text" inputmode="numeric" class="campo-num" id="sim-receber" value="${esc(s.receber)}" placeholder="opcional"></label>
    </form>
    <div class="sim-resultado" id="sim-resultado" aria-live="polite"></div>
  </div>
  <p class="caca-nota">Taxa de 15% em ouro. Em gemas: 15% para item; pokémon paga 13%, 10% ou 7,5% conforme o valor.</p><p class="caca-nota">Anúncio de pokémon paga diária em ouro, que não volta se vender ou cancelar antes. Item não paga diária.</p>`;
  calcularSimulacao();
}
async function calcularSimulacao() {
  const s = simEstado;
  const alvo = $('sim-resultado');
  if (!alvo) return;
  const n = (t) => window.lerInteiroDigitado(t) ?? 0;
  if (['preco', 'qtd', 'receber'].some((k) => String(s[k] ?? '').trim() && window.lerInteiroDigitado(s[k]) == null)) { alvo.innerHTML = '<div class="caca-estado">Só números, como 1.000.000.</div>'; return; }
  if (!(n(s.preco) > 0) && !(n(s.receber) > 0)) { alvo.innerHTML = '<div class="caca-estado">Digite o preço do anúncio (ou quanto quer receber).</div>'; return; }
  const r = await window.hub.simularAnuncio({ tipo: s.tipo, moeda: s.moeda, preco: n(s.preco), qtd: n(s.qtd) || 1, dias: Number(s.dias) || 7, receber: n(s.receber) });
  if (!$('sim-resultado')) return;
  const m = NOME_MOEDA_PR[s.moeda];
  const receber = r.paraReceber ? `<div class="sim-receber"><span class="rotulo">Para receber ${inteiro(r.paraReceber.liquido)} ${m}</span><b>anuncie por ${inteiro(r.paraReceber.preco)}</b>${s.tipo === 'item' ? `<span class="rotulo">cada unidade · ${inteiro(r.paraReceber.total)} no total</span>` : '<span class="rotulo">já com a taxa do jogo</span>'}</div>` : '';
  if (!r.ok) { alvo.innerHTML = `${receber}${n(s.preco) > 0 ? `<div class="caca-estado">${esc(r.erro)}</div>` : ''}`; return; }
  const faixas = r.faixas?.length ? `<table class="caca-tabela sim-faixas"><thead><tr><th scope="col">Faixa</th><th scope="col" class="n">%</th><th scope="col" class="n">Taxa</th></tr></thead><tbody>${r.faixas.map((f) => `<tr><td>${inteiro(f.de)} a ${f.ate != null ? inteiro(f.ate) : 'mais'}</td><td class="n">${dec(f.pct, 1)}%</td><td class="n">${dec(f.valor, 2)}</td></tr>`).join('')}</tbody></table>` : '';
  const diaria = r.diaria ? `<div><span class="rotulo">Diária do anúncio</span><b class="fin-saida">−${compacto(r.diaria.total)}</b><span class="rotulo">${inteiro(r.diaria.porDia)} ouro × ${inteiro(r.diaria.dias)} ${r.diaria.dias === 1 ? 'dia' : 'dias'}, à vista</span></div>` : '';
  const resultado = s.moeda === 'gold'
    ? `<div><span class="rotulo">Sobra em ouro</span><b class="${r.resultadoOuro < 0 ? 'fin-saida' : 'risco-ok'}">${r.resultadoOuro < 0 ? '−' : ''}${compacto(Math.abs(r.resultadoOuro))}</b><span class="rotulo">${r.diaria ? 'o que recebe menos a diária' : 'o que recebe na venda'}</span></div>`
    : `<div><span class="rotulo">Resultado</span><b class="risco-ok">+${compacto(r.resultadoGemas)} gemas</b><span class="rotulo">${r.diaria ? `e −${compacto(r.diaria.total)} de ouro da diária` : 'sem diária'}</span></div>`;
  alvo.innerHTML = `${receber}<div class="caca-resumo">
      <div><span class="rotulo">Total do anúncio</span><b>${compacto(r.total)}</b><span class="rotulo">${m}${r.tipo === 'item' ? ` · ${inteiro(r.qtd)} × ${inteiro(r.unitario)}` : ''}</span></div>
      <div><span class="rotulo">Taxa do jogo</span><b class="fin-saida">−${compacto(r.taxa)}</b><span class="rotulo">${dec(r.pctEfetivo, 2)}% do total</span></div>
      <div><span class="rotulo">Você recebe</span><b>${compacto(r.liquido)}</b><span class="rotulo">${m}, se vender</span></div>
      ${diaria}${resultado}
    </div>${faixas}`;
}
function agendarSimulacao() { clearTimeout(simTimer); simTimer = setTimeout(calcularSimulacao, 250); }
$('precos-corpo').addEventListener('input', (e) => {
  if (e.target.id === 'precos-busca') { precosBusca = e.target.value; clearTimeout(simTimer); simTimer = setTimeout(() => { const pos = e.target.selectionStart; desenharPrecos(); const b = $('precos-busca'); if (b) { b.focus(); b.setSelectionRange(pos, pos); } }, 250); return; }
  const campos = { 'sim-preco': 'preco', 'sim-qtd': 'qtd', 'sim-dias': 'dias', 'sim-receber': 'receber' };
  if (campos[e.target.id]) { simEstado[campos[e.target.id]] = e.target.value; agendarSimulacao(); }
});
$('precos-corpo').addEventListener('click', (e) => {
  const tipo = e.target.closest('#sim-tipo [data-tipo]');
  if (tipo) { simEstado.tipo = tipo.dataset.tipo; desenharSimulador(); return; }
  const moeda = e.target.closest('#sim-moeda [data-sm]');
  if (moeda) { simEstado.moeda = moeda.dataset.sm; desenharSimulador(); return; }
  const b = e.target.closest('[data-simular]');
  if (b && precosDados?.linhas) {
    const l = precosDados.linhas.find((x) => String(x.id) === b.dataset.simular);
    const m = l?.gold?.sugestao ? 'gold' : l?.orb?.sugestao ? 'orb' : 'gold';
    simEstado = { ...simEstado, tipo: 'pokemon', moeda: m, preco: l?.[m]?.sugestao ? inteiro(l[m].sugestao.sugerido.preco) : '', receber: '' };
    precosAba = 'simular';
    carregarPrecos();
    $('precos-status').textContent = l ? `Simulando ${l.nome}${l.shiny ? ' shiny' : ''} pelo preço sugerido em ${NOME_MOEDA_PR[m]}.` : '';
  }
});
$('precos-corpo').addEventListener('submit', (e) => e.preventDefault());
$('precos-abas').addEventListener('click', (e) => { const b = e.target.closest('[data-pr-aba]'); if (b) { precosAba = b.dataset.prAba; carregarPrecos(); } });
$('precos-moeda').addEventListener('click', (e) => { const b = e.target.closest('[data-moeda]'); if (b) { precosMoeda = b.dataset.moeda; carregarPrecos(); } });
$('precos-conta').addEventListener('change', carregarPrecos);
$('precos-fechar').addEventListener('click', () => precosDialogo.close());
precosDialogo.addEventListener('close', () => window.hub.sobreposicao(!!document.querySelector('dialog[open]')));

// ---------- galeria: shiny e drops raros ----------
const galeriaDialogo = $('galeria');
let galeriaTipo = '';
let galeriaBuscaTimer = null;
async function abrirGaleria() {
  if (!galeriaDialogo.open) { window.hub.sobreposicao(true); galeriaDialogo.showModal(); }
  const sel = $('galeria-conta');
  const atual = sel.value;
  sel.innerHTML = `<option value="">Todas</option>${(dados?.contas ?? []).map((c) => `<option value="${esc(c.nick)}" translate="no">${esc(c.nick)}</option>`).join('')}`;
  sel.value = (dados?.contas ?? []).some((c) => c.nick === atual) ? atual : '';
  await carregarGaleria();
}
async function carregarGaleria() {
  for (const b of document.querySelectorAll('#galeria-tipo [data-tipo]')) b.setAttribute('aria-pressed', String(b.dataset.tipo === galeriaTipo));
  const r = await window.hub.galeria({ tipo: galeriaTipo || null, nick: $('galeria-conta').value || null, dias: Number($('galeria-dias').value) || null, busca: $('galeria-busca').value });
  const corpo = $('galeria-corpo');
  if (!r?.ok) { corpo.innerHTML = '<div class="caca-estado">Sem dados.</div>'; return; }
  const ROTULO = { shiny: 'Shiny', ovo: 'Shiny de ovo', drop: 'Drop raro' };
  const cartao = (x) => `<li class="galeria-item galeria-${esc(x.tipo)}">
      <span class="galeria-ic">${x.tipo === 'drop' ? icItem(x.itemId, 40) : icPk([...(x.lts ?? []), ltDoNome(x.nome)], 48)}</span>
      <span class="galeria-txt"><b>${x.tipo !== 'drop' ? '✦ ' : ''}${esc(x.nome)}${x.qtd > 1 ? ` ×${inteiro(x.qtd)}` : ''}</b>
      <small><span class="contagem-mini">${ROTULO[x.tipo]}</span>${x.nivel ? ` nível ${inteiro(x.nivel)}` : ''}${x.qualidade != null ? ` · q${String(x.qualidade).replace('.', ',')}` : ''}${x.potencia ? ` · P${inteiro(x.potencia)}` : ''}</small>
      <small><span translate="no">${esc(x.nick)}</span> · ${esc(dataCurta(x.em))}${x.hunt ? ` · ${esc(x.hunt)}` : ''}${x.de ? `<span class="galeria-de">drop de ${esc(x.de)}</span>` : ''}</small></span></li>`;
  corpo.innerHTML = `<div class="caca-resumo">
      <div><span class="rotulo">Shiny capturados</span><b>${inteiro(r.contagem.shiny)}</b><span class="rotulo">no período e na conta escolhidos</span></div>
      <div><span class="rotulo">Shiny de ovo</span><b>${inteiro(r.contagem.ovo)}</b><span class="rotulo">chocados na chocadeira</span></div>
      <div><span class="rotulo">Drops raros</span><b>${inteiro(r.contagem.drop)}</b><span class="rotulo">fragmentos de chave, shiny, bicicleta e mega</span></div>
    </div>
    ${r.itens.length ? `<ul class="galeria-lista">${r.itens.map(cartao).join('')}</ul>${r.total > r.itens.length ? `<p class="caca-nota fica">Mostrando os ${inteiro(r.itens.length)} mais novos de ${inteiro(r.total)}.</p>` : ''}` : '<div class="caca-estado">Nenhum shiny ou drop raro ainda.</div>'}
    <p class="caca-nota">Com o jogo aberto no hub, a captura aparece só no jogo.</p>`;
  aplicarMedidas(corpo);
  pintarIcones(corpo);
}
$('galeria-tipo').addEventListener('click', (e) => { const b = e.target.closest('[data-tipo]'); if (b) { galeriaTipo = b.dataset.tipo; carregarGaleria(); } });
$('galeria-conta').addEventListener('change', carregarGaleria);
$('galeria-dias').addEventListener('change', carregarGaleria);
$('galeria-busca').addEventListener('input', () => { clearTimeout(galeriaBuscaTimer); galeriaBuscaTimer = setTimeout(carregarGaleria, 250); });
$('galeria-fechar').addEventListener('click', () => galeriaDialogo.close());
galeriaDialogo.addEventListener('close', () => window.hub.sobreposicao(!!document.querySelector('dialog[open]')));

// ---------- treinadores online (1.2) ----------
// O número vem do /saude do jogo (público). Os detalhes são a janela "Treinadores online" do jogo, pedidos por
// uma conta online pelo mesmo comando da tela (só leitura).
function desenharOnline(d) {
  const quando = (t) => (t ? new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
  const on = dados?.online?.online;
  const linhas = [];
  if (on != null) linhas.push(`<div><dt>Online agora</dt><dd>${num(on)}</dd></div>`);
  if (d?.unicos != null) linhas.push(`<div><dt>Pessoas diferentes</dt><dd>${num(d.unicos)}</dd></div>`);
  if (d?.porContas?.some((v) => v)) linhas.push(`<div><dt>Com 1, 2, 3 e 4 contas</dt><dd>${d.porContas.map(num).join(' · ')}</dd></div>`);
  if (d?.paises != null) linhas.push(`<div><dt>Países</dt><dd>${num(d.paises)}</dd></div>`);
  if (d?.recorde?.treinadores) linhas.push(`<div><dt>Recorde de treinadores</dt><dd>${num(d.recorde.treinadores.n)} <small>${esc(quando(d.recorde.treinadores.em))}</small></dd></div>`);
  if (d?.recorde?.unicos) linhas.push(`<div><dt>Recorde de pessoas</dt><dd>${num(d.recorde.unicos.n)} <small>${esc(quando(d.recorde.unicos.em))}</small></dd></div>`);
  $('online-corpo').innerHTML = `<dl class="online-lista">${linhas.join('')}</dl>${d ? '' : '<p class="caca-nota">Pedindo os detalhes ao jogo…</p>'}
    <p class="caca-nota">Números da janela "Treinadores online" do jogo.</p>`;
}
$('rodape-online').addEventListener('click', async () => {
  desenharOnline(dados?.onlineUnicos ?? null);
  abrirDialogo($('online'));
  const r = await window.hub.onlineDetalhes().catch(() => null);
  if (r?.dados) desenharOnline(r.dados);
  else if (r && r.ok === false) $('online-corpo').insertAdjacentHTML('beforeend', `<p class="caca-nota fica">Sem detalhes agora: ${esc(r.motivo ?? 'nenhuma conta online')}.</p>`);
});
window.hub.aoOnlineDetalhes?.((d) => { if ($('online').open) desenharOnline(d); });

$('todas-leves').addEventListener('click', async () => {
  const b = $('todas-leves');
  b.disabled = true;
  if (window.jogosLado.ligado()) await window.jogosLado.ligar(false);
  dados.visores = [];
  desenharConta();
  if (visaoGeral) desenharVisaoGeral();
  const r = await window.hub.todasNaConexaoLeve().catch(() => null);
  b.disabled = false;
  const partes = [];
  if (r?.retomadas?.length) partes.push(`Na conexão leve: ${r.retomadas.join(', ')}`);
  if (r?.puladas?.length) partes.push(`Ficaram de fora: ${r.puladas.map((p) => `${p.nick} (${p.motivo})`).join(', ')}`);
  $('rodape-ultimo').textContent = partes.join('. ') || 'Todas as contas já estavam na conexão leve.';
});

// ---------- Preferências 1.2: seções com resumo, busca e as seções novas ----------
// Cada seção vira um item no menu da esquerda, com uma linha que resume como ela está agora.
const NOMES_TEMA = { atual: 'Clássico', pokeidle: 'PokeIdle', 'pokeidle-escuro': 'PokeIdle escuro', campeonato: 'Campeonato', mistica: 'Mística', pokebola: 'Pokébola', 'rotom-neon': 'Rotom Neon', selva: 'Selva', savana: 'Savana' };
function resumoDaSecao(id, p) {
  const ligado = (x) => (x ? 'ligado' : 'desligado');
  const contar = (o) => Object.values(o ?? {}).filter(Boolean).length;
  switch (id) {
    case 'aparencia': return `${NOMES_TEMA[p.tema] ?? 'PokeIdle'} · ${({ pt: 'Português', en: 'English', es: 'Español' })[p.idioma ?? window.I18N?.idioma] ?? 'Português'}`;
    case 'avisos': return p.avisos.ligado ? `${contar(p.avisos.tipos)} de ${Object.keys(p.avisos.tipos ?? {}).length} tipos` : 'Avisos desligados';
    case 'drops': { const t = (p.catalogoDrops ?? []).length; const off = (p.catalogoDrops ?? []).filter((d) => p.dropsDesligados?.[d.id] === false).length; return `${t - off} de ${t} avisam`; }
    case 'discord': return p.discordSalvo ? `Webhook salvo · ${ligado(p.avisos.discord?.ligado)}` : 'Sem webhook';
    case 'telegram': return p.telegramSalvo ? `Bot salvo · ${ligado(p.avisos.telegram?.ligado)}` : 'Sem bot';
    case 'cartao': return `${contar(p.cartao?.campos)} de ${(p.camposCartao ?? []).length} campos`;
    case 'relatorio': return `${p.flutuante?.porArea !== false ? 'Por área' : 'Lista simples'} · ${contar(p.flutuante?.colunas)} colunas`;
    case 'lives': { const n = (dados?.livesContas ?? []).filter((c) => c.ligada).length; return `${n ? `${n + 1} contas com lives` : 'Só na principal'} · mesmo canal: ${dados?.livesMesmoCanal ? 'sim' : 'não'}`; }
    case 'caca': return [p.chocadeira?.ligado !== false && 'chocadeira', p.voltaHunt?.ligado !== false && 'volta à hunt', p.passe?.ligado && 'Passe', p.vendaNpc?.ligado && 'venda ao NPC'].filter(Boolean).join(', ') || 'Tudo desligado';
    case 'compras': return p.compras?.gemas ? 'Ouro e Gemas' : 'Só ouro';
    case 'leveza': return `Jogo em ${({ ultra: 'ULTRA', economia: 'Economia', jogo: 'Normal' })[p.economia?.jogo ?? 'ultra']} · ${p.leveza?.fps ? `${p.leveza.fps} quadros` : 'sem limite'}`;
    case 'bandeja': return [p.bandeja?.fecharParaBandeja ? 'fica na bandeja' : 'fecha de vez', (p.abrirComWindowsReal ?? p.bandeja?.abrirComWindows) && 'abre com o Windows'].filter(Boolean).join(' · ');
    case 'regras': return p.regras?.aceitas ? 'Confirmadas' : 'Falta confirmar';
    default: return '';
  }
}
function desenharNavPrefs() {
  const p = prefsAtuais;
  if (!p) return;
  const secoes = [...document.querySelectorAll('#prefs-conteudo .prefs-secao')];
  const atual = $('prefs-nav').querySelector('[aria-current="true"]')?.dataset.ir;
  $('prefs-nav').innerHTML = secoes.map((sec) => `<button type="button" data-ir="${sec.dataset.secao}"${sec.hidden ? ' hidden' : ''} aria-current="${sec.dataset.secao === (atual ?? secoes[0]?.dataset.secao)}"><b>${esc(sec.querySelector('h3')?.textContent ?? '')}</b><small>${esc(resumoDaSecao(sec.dataset.secao, p))}</small></button>`).join('');
  mostrarSecaoPrefs();
}
$('prefs-nav').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ir]');
  if (!b) return;
  $('prefs-nav').querySelectorAll('[data-ir]').forEach((x) => x.setAttribute('aria-current', String(x === b)));
  mostrarSecaoPrefs();
});
// Uma seção por vez: a do menu. A busca só diminui o menu.
function mostrarSecaoPrefs() {
  const nav = $('prefs-nav');
  let b = nav.querySelector('[aria-current="true"]:not([hidden])');
  if (!b) {
    b = nav.querySelector('[data-ir]:not([hidden])');
    nav.querySelectorAll('[data-ir]').forEach((x) => x.setAttribute('aria-current', String(x === b)));
  }
  const conteudo = $('prefs-conteudo');
  if (conteudo.dataset.secao === b?.dataset.ir) return; // salvar uma opção redesenha o menu: a página fica onde está
  conteudo.dataset.secao = b?.dataset.ir ?? '';
  for (const sec of conteudo.querySelectorAll('.prefs-secao')) sec.classList.toggle('prefs-outra', sec.dataset.secao !== b?.dataset.ir);
  if (conteudo.paginador) { conteudo.paginador.pagina = 0; conteudo.paginador.pedir(); }
}
// Busca: mostra só as seções com a palavra (no título, nas opções ou nas notas), sem diferenciar acento.
$('prefs-busca').addEventListener('input', () => {
  const q = semAcento($('prefs-busca').value.trim());
  let achou = 0;
  for (const sec of document.querySelectorAll('#prefs-conteudo .prefs-secao')) {
    const bate = !q || semAcento(sec.textContent).includes(q);
    sec.hidden = !bate;
    if (bate) achou++;
  }
  $('prefs-nada').hidden = achou > 0;
  desenharNavPrefs();
});
prefsDialogo.addEventListener('close', () => {
  if (!$('prefs-busca').value) return;
  $('prefs-busca').value = '';
  for (const sec of document.querySelectorAll('#prefs-conteudo .prefs-secao')) sec.hidden = false;
  $('prefs-nada').hidden = true;
});

function caixas(lista, marcado, atributo) {
  return lista.map(([k, nome]) => `<label class="chave prefs-linha"><input type="checkbox" ${atributo}="${esc(k)}"${marcado(k) ? ' checked' : ''}> ${esc(nome)}</label>`).join('');
}
function desenharPrefsNovas(p) {
  // Drops raros, por grupo (Nas hunts / Boss e Torre).
  const grupos = p.gruposDrop ?? { hunt: 'Nas hunts', boss: 'Boss e Torre' };
  $('prefs-drops').innerHTML = Object.entries(grupos).map(([g, nome]) => {
    const itens = (p.catalogoDrops ?? []).filter((d) => d.grupo === g);
    return itens.length ? `<fieldset class="prefs-grupo"><legend>${esc(nome)}</legend>${caixas(itens.map((d) => [String(d.id), d.nome]), (id) => p.dropsDesligados?.[id] !== false, 'data-drop')}</fieldset>` : '';
  }).join('');
  $('prefs-campos').innerHTML = caixas(p.camposCartao ?? [], (k) => p.cartao?.campos?.[k] !== false, 'data-campo');
  $('prefs-fl-area').checked = p.flutuante?.porArea !== false;
  $('prefs-fl-colunas').innerHTML = caixas(p.colunasFlutuante ?? [], (k) => p.flutuante?.colunas?.[k] !== false, 'data-coluna');
  $('prefs-lives-mesmo').checked = !!dados?.livesMesmoCanal;
  desenharPrioridade();
  const regras = (p.regrasLista ?? []).map((r) => `<li><b>${esc(r.titulo)}</b><span>${esc(r.texto)}</span></li>`).join('');
  $('prefs-regras').innerHTML = regras;
  $('regras-lista').innerHTML = regras;
  $('prefs-regras-status').textContent = p.regras?.aceitas ? `Você confirmou as regras dos Termos de ${p.regras.aceitas.split('-').reverse().join('/')}.` : 'Você ainda não confirmou as regras.';
}
function lerPrefsNovas() {
  const desligados = {};
  document.querySelectorAll('#prefs-drops input[data-drop]').forEach((i) => { if (!i.checked) desligados[i.dataset.drop] = false; });
  const campos = {};
  document.querySelectorAll('#prefs-campos input[data-campo]').forEach((i) => { campos[i.dataset.campo] = i.checked; });
  const colunas = {};
  document.querySelectorAll('#prefs-fl-colunas input[data-coluna]').forEach((i) => { colunas[i.dataset.coluna] = i.checked; });
  return { economia: { servidor: $('prefs-eco-servidor').checked, jogo: document.querySelector('#prefs-modo-jogo [aria-pressed="true"]')?.dataset.modo ?? 'ultra' }, dropsDesligados: desligados, cartao: { campos }, flutuante: { colunas, porArea: $('prefs-fl-area').checked } };
}
for (const [id, sim] of [['prefs-drops-todos', true], ['prefs-drops-nenhum', false]]) {
  $(id).addEventListener('click', () => { document.querySelectorAll('#prefs-drops input[data-drop]').forEach((i) => { i.checked = sim; }); salvarPrefsTela(); });
}

// Prioridade dos canais: por conta e por plataforma. Os da lista vêm primeiro, na ordem; ↑ e ↓ trocam a posição.
let prioridadeConta = '';
let prioridadePlataforma = 'twitch';
function desenharPrioridade() {
  const contas = [{ nick: '', nome: `${dados?.contas?.find((c) => c.principal)?.nick ?? 'Principal'} (principal)`, lista: dados?.livesPrioridade, subs: dados?.livesSubs },
    ...(dados?.livesContas ?? []).filter((c) => c.ligada).map((c) => ({ nick: c.nick, nome: c.nick, lista: c.prioridade, subs: c.subs }))];
  if (!contas.some((c) => c.nick === prioridadeConta)) prioridadeConta = '';
  const c = contas.find((x) => x.nick === prioridadeConta) ?? contas[0];
  const escolhidos = c.lista?.[prioridadePlataforma] ?? [];
  const oficiais = (dados?.oficiais?.[prioridadePlataforma] ?? []).map((o) => o.canal ?? o).filter((x) => typeof x === 'string');
  const todos = [...new Set([...escolhidos, ...oficiais])];
  const subs = new Set(c.subs?.[prioridadePlataforma] ?? []);
  $('prefs-prioridade').innerHTML = `<div class="prio-topo">
      <label>Conta <select id="prio-conta">${contas.map((x) => `<option value="${esc(x.nick)}"${x.nick === c.nick ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
      <div class="caca-ordem" role="group" aria-label="Plataforma"><button type="button" data-prio-plat="twitch" aria-pressed="${prioridadePlataforma === 'twitch'}">Twitch</button><button type="button" data-prio-plat="kick" aria-pressed="${prioridadePlataforma === 'kick'}">Kick</button></div>
    </div>
    <ol class="prio-lista">${todos.map((canal, i) => {
      const na = escolhidos.includes(canal);
      return `<li data-canal="${esc(canal)}" class="${na ? 'na-lista' : ''}"><span class="prio-pos">${na ? escolhidos.indexOf(canal) + 1 : '–'}</span><span class="prio-canal" translate="no">${esc(canal)}${subs.has(canal) ? ' <small class="prio-sub">sub</small>' : ''}</span>
        ${na ? `<button type="button" class="botao-pequeno" data-prio="subir" aria-label="Subir ${esc(canal)}"${escolhidos.indexOf(canal) === 0 ? ' disabled' : ''}>↑</button><button type="button" class="botao-pequeno" data-prio="descer" aria-label="Descer ${esc(canal)}"${escolhidos.indexOf(canal) === escolhidos.length - 1 ? ' disabled' : ''}>↓</button><button type="button" class="botao-pequeno" data-prio="tirar">Tirar</button>` : '<button type="button" class="botao-pequeno" data-prio="pôr">Pôr na lista</button>'}</li>`;
    }).join('') || '<li class="espera">A lista de lives ainda não chegou.</li>'}</ol>`;
}
$('prefs-prioridade').addEventListener('change', (e) => { if (e.target.id === 'prio-conta') { prioridadeConta = e.target.value; desenharPrioridade(); } });
$('prefs-prioridade').addEventListener('click', async (e) => {
  const plat = e.target.closest('[data-prio-plat]');
  if (plat) { prioridadePlataforma = plat.dataset.prioPlat; desenharPrioridade(); return; }
  const b = e.target.closest('[data-prio]');
  if (!b) return;
  const canal = b.closest('[data-canal]').dataset.canal;
  const atual = prioridadeConta ? (dados?.livesContas?.find((c) => c.nick === prioridadeConta)?.prioridade?.[prioridadePlataforma] ?? []) : (dados?.livesPrioridade?.[prioridadePlataforma] ?? []);
  let lista = [...atual];
  const i = lista.indexOf(canal);
  if (b.dataset.prio === 'pôr') lista.push(canal);
  else if (b.dataset.prio === 'tirar') lista = lista.filter((x) => x !== canal);
  else if (b.dataset.prio === 'subir' && i > 0) [lista[i - 1], lista[i]] = [lista[i], lista[i - 1]];
  else if (b.dataset.prio === 'descer' && i >= 0 && i < lista.length - 1) [lista[i + 1], lista[i]] = [lista[i], lista[i + 1]];
  await window.hub.prioridadeDasLives(prioridadeConta || null, prioridadePlataforma, lista);
  // Atualiza a cópia local para redesenhar na hora (a próxima atualização da janela confirma).
  if (prioridadeConta) { const c = dados.livesContas.find((x) => x.nick === prioridadeConta); if (c) c.prioridade = { ...c.prioridade, [prioridadePlataforma]: lista }; }
  else dados.livesPrioridade = { ...dados.livesPrioridade, [prioridadePlataforma]: lista };
  $('prefs-status').textContent = 'Salvo.';
  desenharPrioridade();
});

// ---------- regras do jogo: na primeira abertura e ao adicionar conta (1.2) ----------
function abrirRegras() {
  $('regras-li').checked = false;
  $('regras-ok').disabled = true;
  window.hub.lerPrefs().then((p) => { $('regras-lista').innerHTML = (p.regrasLista ?? []).map((r) => `<li><b>${esc(r.titulo)}</b><span>${esc(r.texto)}</span></li>`).join(''); }).catch(() => {});
  abrirDialogo($('regras'));
}
$('regras-li').addEventListener('change', (e) => { $('regras-ok').disabled = !e.target.checked; });
$('regras-ok').addEventListener('click', async () => {
  await window.hub.aceitarRegras();
  $('regras').close();
  if (prefsDialogo.open) { prefsAtuais = await window.hub.lerPrefs(); desenharPrefs(); }
});
// Sem confirmar, o Esc não fecha a tela das regras na primeira vez.
$('regras').addEventListener('cancel', (e) => { if (!dados?.regrasAceitas) e.preventDefault(); });
$('regras').addEventListener('close', () => window.hub.sobreposicao(!!document.querySelector('dialog[open]')));
$('prefs-regras-ver').addEventListener('click', abrirRegras);
let regrasMostradas = false;
function conferirRegras() {
  if (regrasMostradas || !dados || dados.regrasAceitas !== false) return;
  regrasMostradas = true;
  abrirRegras();
}
$('vinculo-sim').addEventListener('change', (e) => { $('vinculo-ok').disabled = !e.target.checked; });
$('vinculo-cancelar').addEventListener('click', () => $('vinculo').close());
$('vinculo').addEventListener('close', () => window.hub.sobreposicao(!!document.querySelector('dialog[open]')));
$('vinculo-ok').addEventListener('click', async () => {
  $('vinculo').close();
  const r = await window.hub.adicionarConta();
  if (r?.ok) contaAtual = r.nick;
});

// ---------- lives nas outras contas (1.2) ----------
// Desligado em cada conta até você ligar. Cada conta tem o próprio login da Twitch e da Kick.
function desenharLivesDasContas() {
  const contas = dados?.livesContas ?? [];
  const caixa = $('lives-outras');
  porOculto(caixa, !contas.length);
  if (!contas.length) return;
  const ligadas = contas.filter((c) => c.ligada).length;
  porTexto($('lives-outras-resumo'), `${ligadas} de ${contas.length} ${contas.length === 1 ? 'conta' : 'contas'}`);
  const linhaLugar = (l) => `<li><span class="lo-plat lo-${l.plataforma}">${l.plataforma === 'twitch' ? 'Twitch' : 'Kick'}</span>
    <span class="lo-canal" translate="no">${l.canal ? esc(l.canal) : l.espera ? `abre em ${l.espera.emS} s` : '—'}${l.sub ? ' <small class="prio-sub">sub</small>' : ''}</span>
    <span class="lo-num">${l.saldo != null ? `${num(l.saldo)}${l.saldoExato ? '' : '~'}` : '—'}</span>
    <span class="lo-num">${l.pontosH != null ? `${num(l.pontosH)}/h` : ''}</span>
    ${l.canal ? `<button type="button" class="botao-pequeno" data-lo-sub="${l.indice}" aria-pressed="${!!l.sub}" title="Marque se esta conta é sub neste canal">★</button><button type="button" class="botao-pequeno" data-lo-resgatar="${l.indice}">Resgatar</button>` : ''}</li>`;
  const html = contas.map((c) => `<section class="lo-conta" data-nick="${esc(c.nick)}">
    <header><b translate="no">${esc(c.nick)}</b>
      <button type="button" class="modo-leve" data-lo-ligar="${esc(c.nick)}" aria-pressed="${c.ligada}"><span class="modo-leve-chave" aria-hidden="true"></span><span>${c.ligada ? 'Lives ligadas' : 'Lives desligadas'}</span></button>
    </header>
    ${c.ligada ? `<div class="lo-logins">
      <button type="button" class="selo selo-twitch" data-lo-entrar="twitch" data-ok="${!!c.logado?.twitch}">${c.logado?.twitch ? 'Twitch conectada' : 'Entrar na Twitch'}</button>
      <button type="button" class="selo selo-kick" data-lo-entrar="kick" data-ok="${!!c.logado?.kick}">${c.logado?.kick ? 'Kick conectada' : 'Entrar na Kick'}</button>
    </div>
    <ul class="lo-lugares">${c.lugares.map(linhaLugar).join('')}</ul>` : ''}
  </section>`).join('');
  trocarHTML($('lives-outras-lista'), html);
}
let contaParaLigar = null;
$('lives-outras-lista').addEventListener('click', async (e) => {
  const nick = e.target.closest('[data-nick]')?.dataset.nick;
  const ligar = e.target.closest('[data-lo-ligar]');
  if (ligar) {
    const c = dados.livesContas.find((x) => x.nick === nick);
    if (c?.ligada) { await window.hub.ligarLivesDaConta(nick, false); return; }
    // Antes de ligar: a memória estimada (as lives abertas agora e o que esta conta soma).
    contaParaLigar = nick;
    const m = dados.livesMemoria;
    $('acl-nick').textContent = nick;
    $('acl-memoria').textContent = m ? `esta conta soma uns ${num(m.porContaMB)} MB; o total fica perto de ${num(m.abertasMB + m.porContaMB)} MB.` : 'cada live usa uns 250 MB.';
    abrirDialogo($('aviso-conta-lives'));
    return;
  }
  const entrar = e.target.closest('[data-lo-entrar]');
  if (entrar) {
    if (entrar.dataset.loEntrar === 'kick' && entrar.dataset.ok !== 'true') {
      contaParaLigar = nick;
      $('ak-nick').textContent = nick;
      $('ak-nick2').textContent = nick;
      abrirDialogo($('aviso-kick'));
      return;
    }
    window.hub.entrarLive(entrar.dataset.loEntrar, nick);
    return;
  }
  const sub = e.target.closest('[data-lo-sub]');
  if (sub) {
    const l = (dados.lives ?? []).find((x) => x.indice === Number(sub.dataset.loSub));
    if (l?.canal) await window.hub.marcarSub(l.plataforma, l.canal, !l.sub, nick);
    return;
  }
  const res = e.target.closest('[data-lo-resgatar]');
  if (res) window.hub.resgatar(Number(res.dataset.loResgatar));
});
$('acl-cancelar').addEventListener('click', () => $('aviso-conta-lives').close());
$('acl-ligar').addEventListener('click', async () => {
  $('aviso-conta-lives').close();
  const r = await window.hub.ligarLivesDaConta(contaParaLigar, true);
  if (!r?.ok) $('rodape-ultimo').textContent = `Lives de ${contaParaLigar}: ${r?.motivo ?? 'não ligou'}`;
});
$('ak-cancelar').addEventListener('click', () => $('aviso-kick').close());
$('ak-entrar').addEventListener('click', () => { $('aviso-kick').close(); window.hub.entrarLive('kick', contaParaLigar); });
for (const id of ['aviso-conta-lives', 'aviso-kick']) $(id).addEventListener('close', () => window.hub.sobreposicao(!!document.querySelector('dialog[open]')));

document.addEventListener('click', (e) => { if (e.target.closest('[data-abrir-poder]')) window.abrirSimulador({ nick: contaAtual }); });

// ---------- 1.3: páginas no lugar da rolagem ----------
// Corpo das janelas, registro, "Como funciona", detalhes da conta e coluna das lives: o que não cabe vira
// páginas (‹ Anterior · 1 / 3 · Próxima ›). Ver paginas.js.
window.paginar($('prefs-conteudo'), { dentro: true }); // a barra fica na coluna do conteúdo, não embaixo do menu
for (const c of document.querySelectorAll('dialog .caca-corpo, .registro-corpo, .info-popup-corpo')) window.paginar(c);
window.paginar($('conta-detalhes'), { base: true, dentro: true });
window.paginar($('visao-geral'), { aoMudar: () => aplicarMedidas($('visao-geral')) });
window.paginar(document.querySelector('.coluna-lives'), { fixos: '.lives-cabeca', dentro: true, aoMudar: () => { ajustarVideos(); enviarLimitesDasLives(); } });
