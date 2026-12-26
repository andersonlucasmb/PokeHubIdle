/* global $, esc, porTexto, porOculto, classeDe, dados, visaoGeral, mostrarPainelLives, enviarLimitesDoVisor */
// Visão geral > Jogos: a tela do jogo de cada conta, lado a lado. A grade escolhe quantas colunas usar pelo formato do
// espaço; um clique em Ampliar mostra uma só, com as outras abertas atrás. O jogo é uma janela por cima da página: aqui
// só se diz onde cada um fica (posicoes).
// E as fotos: com um menu aberto, o jogo e as lives saem da frente e deixam uma foto no lugar.
(() => {
  const barra = $('visao-barra');
  const grade = $('quadros');
  const coluna = document.querySelector('.coluna-conta');
  const VAO = 8;
  const CABECA = 34;
  let ligado = false;
  let ampliado = null;
  let livesEscondidas = false; // o painel das lives saiu para dar lugar aos jogos
  let fora = [];
  const abrindo = new Set();
  const celulas = new Map();

  const abertos = () => dados?.visores ?? [];
  const contas = () => [...(dados?.contas ?? [])].sort((a, b) => (b.principal === true) - (a.principal === true));

  // Colunas que deixam o jogo maior, perto do formato de uma tela (16:9).
  function colunasPara(n, largura, altura) {
    let melhor = [1, 0];
    for (let c = 1; c <= n; c++) {
      const linhas = Math.ceil(n / c);
      const w = (largura - VAO * (c - 1)) / c;
      const h = (altura - VAO * (linhas - 1)) / linhas - CABECA;
      const k = Math.min(w / 1280, h / 720);
      if (k > melhor[1]) melhor = [c, k];
    }
    return melhor[0];
  }

  function celula(nick) {
    if (celulas.has(nick)) return celulas.get(nick);
    const el = document.createElement('article');
    el.className = 'quadro';
    el.dataset.nick = nick;
    el.innerHTML = `<header class="quadro-cabeca"><span class="luz" aria-hidden="true"></span><b class="quadro-nick" translate="no">${esc(nick)}</b><span class="quadro-mapa"></span><button type="button" class="botao-pequeno" data-quadro="ampliar"></button><button type="button" class="botao-pequeno" data-quadro="abrir"></button></header><div class="quadro-tela"><p class="quadro-aviso"></p></div>`;
    celulas.set(nick, el);
    return el;
  }

  const motivo = (c) => ({
    'aberta-em-outro-lugar': 'Esta conta está aberta em outro lugar. Abrir aqui derruba a outra.',
    'sem-nick': 'Conta sem personagem.',
    excluida: 'Conta excluída no jogo.',
    'sessao-invalida': 'Sessão vencida: entre de novo em Adicionar.',
  })[c.status] ?? 'Jogo fechado.';

  function desenhar() {
    if (!ligado || !dados) return;
    const lista = contas();
    if (ampliado && !lista.some((c) => c.nick === ampliado)) ampliado = null;
    for (const [nick, el] of celulas) if (!lista.some((c) => c.nick === nick)) { el.remove(); celulas.delete(nick); }
    for (const c of lista) {
      const el = celula(c.nick);
      if (!el.isConnected) grade.append(el);
      const aberto = abertos().includes(c.nick);
      if (aberto) abrindo.delete(c.nick);
      porOculto(el, !!ampliado && ampliado !== c.nick);
      el.querySelector('.luz').className = `luz ${aberto ? 'online' : classeDe(c.status)}`;
      porTexto(el.querySelector('.quadro-mapa'), [c.mapa ? c.mapa.replace(/[-_]/g, ' ') : '', c.nivel != null ? `nv ${c.nivel}` : ''].filter(Boolean).join(' · '));
      porTexto(el.querySelector('.quadro-aviso'), aberto ? '' : abrindo.has(c.nick) ? 'Abrindo o jogo…' : motivo(c));
      porTexto(el.querySelector('[data-quadro="ampliar"]'), ampliado === c.nick ? 'Ver todas' : 'Ampliar');
      porOculto(el.querySelector('[data-quadro="ampliar"]'), lista.length < 2);
      const b = el.querySelector('[data-quadro="abrir"]');
      porTexto(b, aberto || abrindo.has(c.nick) ? 'Fechar' : 'Abrir');
      b.disabled = abrindo.has(c.nick);
      el.classList.toggle('fora', fora.includes(c.nick) && !aberto);
    }
    arrumar();
  }

  let zoomMostrado = 0;
  function arrumar() {
    if (!ligado) return;
    const n = ampliado ? 1 : Math.max(1, contas().length);
    const c = colunasPara(n, grade.clientWidth, grade.clientHeight);
    const modelo = `repeat(${c}, minmax(0, 1fr))`;
    if (grade.style.gridTemplateColumns !== modelo) grade.style.gridTemplateColumns = modelo;
    enviarLimitesDoVisor();
    clearTimeout(zoomMostrado);
    zoomMostrado = setTimeout(mostrarZoom, 150);
  }
  async function mostrarZoom() {
    if (ligado) porTexto($('quadros-zoom'), `${Math.round((await window.hub.zoomAgora(true)) * 100)}%`);
  }
  async function zoom(passo) {
    porTexto($('quadros-zoom'), `${Math.round((await window.hub.zoomDoJogo(passo, true)) * 100)}%`);
  }

  async function abrir(so) {
    for (const c of contas()) if ((so ? c.nick === so : !['aberta-em-outro-lugar', 'sem-nick', 'excluida', 'sessao-invalida'].includes(c.status)) && !abertos().includes(c.nick)) abrindo.add(c.nick);
    desenhar();
    const r = await window.hub.abrirQuadros(so).catch(() => null);
    if (!so) fora = r?.fora ?? [];
    // O que não abriu até aqui não vai abrir: o botão volta.
    setTimeout(() => { abrindo.clear(); desenhar(); }, 1200);
  }

  async function ligar(sim) {
    sim = !!sim && visaoGeral && (dados?.contas?.length ?? 0) > 0;
    if (sim === ligado) return;
    ligado = sim;
    ampliado = null;
    abrindo.clear();
    barra.querySelectorAll('[data-visao]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.visao === 'jogos') === sim)));
    porOculto($('quadros-ajustes'), !sim);
    porOculto(grade, !sim);
    porOculto($('visao-geral'), sim || !visaoGeral);
    coluna.classList.toggle('em-quadros', sim);
    if (sim) {
      livesEscondidas = !document.querySelector('.principal').classList.contains('sem-lives');
      if (livesEscondidas) mostrarPainelLives(false, false);
      window.hub.lerPrefs().then((p) => { $('quadros-modo').value = p?.jogo?.modoQuadros ?? 'cena'; }).catch(() => {});
      await abrir();
    } else {
      if (livesEscondidas) mostrarPainelLives(true, false);
      livesEscondidas = false;
      enviarLimitesDoVisor();
      await window.hub.fecharJogo().catch(() => {});
    }
  }

  function ampliar(nick) {
    ampliado = ampliado === nick ? null : nick;
    desenhar();
  }

  barra.addEventListener('click', (e) => {
    const v = e.target.closest('[data-visao]');
    if (v) ligar(v.dataset.visao === 'jogos');
  });
  $('quadros-menos').addEventListener('click', () => zoom(-1));
  $('quadros-mais').addEventListener('click', () => zoom(1));
  $('quadros-auto').addEventListener('click', () => zoom(0));
  // O modo só vale quando a página do jogo abre: fecha e abre de novo.
  $('quadros-modo').addEventListener('change', async (e) => {
    await window.hub.modoDosQuadros(e.target.value);
    await window.hub.fecharJogo();
    if (dados) dados.visores = [];
    await abrir();
  });
  grade.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-quadro]');
    if (!b) return;
    const { nick } = b.closest('.quadro').dataset;
    if (b.dataset.quadro === 'ampliar') { ampliar(nick); return; }
    if (abertos().includes(nick)) {
      dados.visores = abertos().filter((n) => n !== nick);
      if (ampliado === nick) ampliado = null;
      desenhar();
      await window.hub.fecharJogo(nick);
    } else await abrir(nick);
  });
  $('lives-painel').addEventListener('click', () => { livesEscondidas = false; }); // você escolheu: não mexe mais ao sair
  new ResizeObserver(() => arrumar()).observe(grade);

  window.jogosLado = {
    ligado: () => ligado,
    ligar,
    ampliar,
    desenhar,
    zoom,
    posicoes() {
      const mapa = {};
      for (const [nick, el] of celulas) {
        if (el.hidden || !abertos().includes(nick)) continue;
        const r = el.querySelector('.quadro-tela').getBoundingClientRect();
        mapa[nick] = { x: r.x, y: r.y, width: r.width, height: r.height, quadro: true };
      }
      return mapa;
    },
  };

  // ---------- fotos no lugar do jogo e das lives ----------
  let sair = 0;
  function porFoto(onde, url) {
    if (!onde) return null;
    let img = onde.querySelector(':scope > .foto');
    if (!img) { img = document.createElement('img'); img.className = 'foto'; img.alt = ''; img.setAttribute('aria-hidden', 'true'); onde.append(img); }
    if (img.src !== url) img.src = url;
    return img.decode().catch(() => {});
  }
  window.hub.aoFotografar(async (f) => {
    clearTimeout(sair);
    if (!f) {
      // O jogo já voltou para cima da foto: ela sai um instante depois, sem piscar.
      sair = setTimeout(() => { document.querySelectorAll('.foto').forEach((x) => x.remove()); document.body.classList.remove('com-foto'); }, 200);
      return;
    }
    await Promise.all([
      ...(f.jogos ?? []).map((x) => porFoto(ligado ? celulas.get(x.nick)?.querySelector('.quadro-tela') : $('visor'), x.url)),
      ...(f.videos ?? []).map((x) => porFoto(document.querySelector(`.tela[data-lugar="${Number(x.lugar)}"] .tela-video`), x.url)),
    ]);
    if (f.jogos?.length) document.body.classList.add('com-foto');
    if (f.videos) requestAnimationFrame(() => requestAnimationFrame(() => window.hub.fotosPostas()));
  });
})();
