/* global $, esc, inteiro, dec, compacto, segundos, tabela, trocarHTML, aplicarMedidas, dados, contaAtual, TIPO_PT, icPkFluido, icShiny, ltDoNome, abrirDialogo */
// Simulador de pokémon: status e poder em qualquer nível, na caça (PvE), no ginásio e PvP ranqueado e na Guerra de Guildas.
// Você mexe na ficha à esquerda e o resultado muda na hora. Quem faz a conta é o processo principal (src/simulador.js).
(() => {
  const dialogo = $('poder');
  const STATS = [['hp', 'HP'], ['atk', 'Ataque'], ['def', 'Defesa'], ['spAtk', 'At. especial'], ['spDef', 'Def. especial'], ['speed', 'Velocidade']];
  const MODOS = [['pve', 'Caça (PvE)'], ['ginasio', 'Ginásio e ranqueado'], ['guerra', 'Guerra de Guildas']];
  const LIVRE = 'livre';
  let lista = null; // { nick, pokemons, especies }
  let quem = { id: null, speciesId: null }; // o pokémon da conta, ou uma espécie qualquer
  let mudancas = {};
  let resposta = null;
  let aba = 'poder';
  let rival = null;
  let pedido = 0;
  let espera = null;

  // Troca o conteúdo sem perder a barra de páginas, que mora dentro da mesma caixa.
  const por = (el, html) => { trocarHTML(el, html); if (el.paginador && !el.paginador.barra.isConnected) el.append(el.paginador.barra); };
  const tipo = (t) => esc(TIPO_PT[t] ?? t ?? '');
  const variacao = (v) => (v == null || Math.abs(v) < 0.0005 ? '<span class="pd-igual">=</span>' : `<span class="${v > 0 ? 'pd-sobe' : 'pd-desce'}">${v >= 9 ? `×${dec(1 + v, 0)}` : `${v > 0 ? '+' : '−'}${dec(v < -0.99 ? 99 : Math.abs(v) * 100, Math.abs(v) < 0.1 ? 1 : 0)}%`}</span>`);
  const chance = (v) => (v > 0 && v < 0.01 ? 'menos de 1%' : v < 1 && v > 0.99 ? 'mais de 99%' : `${inteiro(v * 100)}%`);
  const mais = (a, b) => (b > 0 ? a / b - 1 : null);

  async function abrir({ nick = null, id = null } = {}) {
    abrirDialogo(dialogo);
    const contas = dados?.contas ?? [];
    $('poder-conta').innerHTML = contas.map((c) => `<option value="${esc(c.nick)}" translate="no">${esc(c.nick)}</option>`).join('');
    $('poder-conta').value = nick ?? contaAtual ?? contas[0]?.nick ?? '';
    $('poder-conta-campo').hidden = contas.length < 2;
    await carregar(id);
  }
  async function carregar(id = null) {
    por($('poder-ficha'), '');
    por($('poder-resultado'), '<div class="caca-estado">Carregando seus pokémon e o catálogo do jogo…</div>');
    const r = await window.hub.poderLista($('poder-conta').value || null);
    if (!r?.ok) { por($('poder-resultado'), `<div class="caca-estado">${esc(r?.erro ?? 'Não deu para carregar agora.')}</div>`); return; }
    lista = r;
    rival = null;
    const primeiro = r.pokemons.find((p) => String(p.id) === String(id)) ?? r.pokemons[0];
    escolher(primeiro ? { id: primeiro.id, speciesId: null } : { id: null, speciesId: r.especies[0]?.id ?? null });
  }
  function escolher(novo, manter = {}) {
    quem = novo;
    mudancas = manter;
    resposta = null;
    calcular(true);
  }

  // ---------- a conta ----------
  function pedirConta() { clearTimeout(espera); espera = setTimeout(() => calcular(false), 90); }
  async function calcular(novaFicha) {
    clearTimeout(espera);
    const n = ++pedido;
    const r = await window.hub.poderSimular({ nick: lista?.nick, id: quem.id, speciesId: quem.speciesId, mudancas, rival: rival ? { nick: lista?.nick, id: rival } : null });
    if (n !== pedido || !dialogo.open) return; // já pediram outra
    resposta = r;
    const naEspecie = document.activeElement?.id === 'pd-especie';
    if (r?.ok && novaFicha) desenharFicha();
    if (naEspecie) $('pd-especie')?.focus();
    if (r?.ok) acertarFicha();
    desenhar();
  }

  // ---------- a ficha (à esquerda) ----------
  const campo = (nome, valor, rotulo, extra = '') => `<label class="pd-campo"><span>${rotulo}</span><input type="text" inputmode="numeric" data-campo="${nome}" value="${esc(valor)}" autocomplete="off"${extra}></label>`;
  function desenharFicha() {
    const f = resposta.ficha;
    const opcao = (p) => `<option value="${esc(p.id)}" translate="no">${esc(p.nome)} nv ${inteiro(p.nivel)}${p.shiny ? ' ✨' : ''}</option>`;
    const grupo = (nome, itens) => (itens.length ? `<optgroup label="${nome}">${itens.map(opcao).join('')}</optgroup>` : '');
    const daEquipe = lista.pokemons.filter((p) => p.papel);
    const outros = lista.pokemons.filter((p) => !p.papel);
    por($('poder-ficha'), `
      <fieldset class="pd-bloco"><legend>Pokémon</legend>
        <select id="pd-quem" aria-label="Pokémon">${grupo('Equipe', daEquipe)}${grupo(outros.length < lista.total - daEquipe.length ? 'Outros, os de maior nível' : 'Outros', outros)}<optgroup label="Sem ser seu"><option value="${LIVRE}">Qualquer espécie…</option></optgroup></select>
        ${quem.id == null ? `<input type="text" id="pd-especie" list="pd-especies" aria-label="Espécie" placeholder="Nome da espécie" value="${esc(lista.especies.find((e) => e.id === quem.speciesId)?.nome ?? '')}" autocomplete="off" translate="no"><datalist id="pd-especies">${lista.especies.map((e) => `<option value="${esc(e.nome)}">`).join('')}</datalist>` : ''}
        ${resposta.formas.length > 1 ? `<label class="pd-campo pd-largo"><span>Forma</span><select id="pd-forma">${resposta.formas.map((x) => `<option value="${x.speciesId}">${esc(x.nome)}${x.tipo === 'agora' ? ' (hoje)' : x.tipo === 'mega' ? ' (Mega)' : ''}</option>`).join('')}</select></label>` : ''}
      </fieldset>
      <fieldset class="pd-bloco"><legend>Nível</legend>
        <div class="pd-nivel"><button type="button" class="botao-pequeno" data-soma="-100">−100</button><input type="text" inputmode="numeric" data-campo="level" aria-label="Nível" autocomplete="off"><button type="button" class="botao-pequeno" data-soma="100">+100</button></div>
        <input type="range" id="pd-regua" min="1" max="${Math.max(3000, Math.ceil((f.level * 1.6) / 1000) * 1000)}" step="1" aria-label="Nível, na régua">
      </fieldset>
      <fieldset class="pd-bloco"><legend>IV de cada status</legend>
        <div class="pd-grade">${STATS.map(([k, n]) => campo(`ivs.${k}`, f.ivs[k], n, ` title="IV de ${n}: de 1 a 32"`)).join('')}</div>
        <div class="pd-grade">${campo('quality', dec(f.quality, 3), 'Qualidade', ' title="De 0,8 a 1,8"')}
          <label class="pd-campo"><span>Potência</span><select data-campo="potencia">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}">P${n}</option>`).join('')}</select></label>
          <label class="pd-marca"><input type="checkbox" data-campo="shiny">${icShiny()} Shiny</label></div>
      </fieldset>
      <fieldset class="pd-bloco"><legend>Refino</legend>
        <div class="pd-grade">${STATS.slice(0, 5).map(([k, n]) => campo(`refino.${k}`, f.refino[k], n)).join('')}</div>
      </fieldset>
      <fieldset class="pd-bloco pd-zmove">
        <div class="pd-dupla"><span>Z-Move</span><select data-campo="tmElemental" aria-label="Tipo do Z-Move"><option value="">Nenhum</option>${Object.entries(TIPO_PT).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>
        <select data-campo="tmFisico" aria-label="Categoria do Z-Move"><option value="">Especial</option><option value="1">Físico</option></select></div>
      </fieldset>
      <button type="button" class="botao-pequeno pd-voltar" id="pd-voltar">Voltar aos valores de hoje</button>`);
    $('pd-quem').value = quem.id == null ? LIVRE : String(quem.id);
    const forma = $('pd-forma');
    if (forma) forma.value = String(f.speciesId);
  }
  // Os campos seguem a ficha calculada (que respeita os limites do jogo), menos o que está sendo digitado.
  function acertarFicha() {
    const f = resposta.ficha;
    const acertar = (el, v) => { if (el && el !== document.activeElement && el.value !== String(v)) el.value = v; };
    for (const el of $('poder-ficha').querySelectorAll('[data-campo]')) {
      const [a, b] = el.dataset.campo.split('.');
      const v = b ? f[a][b] : f[a];
      if (el.type === 'checkbox') el.checked = !!v;
      else if (a === 'quality') acertar(el, dec(v, 3));
      else if (a === 'tmFisico') { acertar(el, v ? '1' : ''); el.disabled = !f.tmElemental; } else acertar(el, a === 'level' ? inteiro(v) : v ?? '');
      if (el !== document.activeElement) el.removeAttribute('aria-invalid');
    }
    acertar($('pd-regua'), Math.min(Number($('pd-regua').max), f.level));
    $('pd-voltar').disabled = !resposta.mudou;
  }
  function mudar(nome, v) {
    const [a, b] = nome.split('.');
    if (b) mudancas[a] = { ...mudancas[a], [b]: v }; else mudancas[a] = v;
    pedirConta();
  }
  function lerCampoDaFicha(el) {
    const nome = el.dataset.campo;
    if (el.type === 'checkbox') return mudar(nome, el.checked);
    if (nome === 'tmElemental') return mudar(nome, el.value || null);
    if (nome === 'tmFisico') return mudar(nome, el.value === '1');
    if (nome === 'potencia') return mudar(nome, Number(el.value));
    const texto = el.value.trim();
    const n = nome === 'quality' ? (/^\d([.,]\d{1,3})?$/.test(texto) ? Number(texto.replace(',', '.')) : null) : window.lerInteiroDigitado(texto);
    el.toggleAttribute('aria-invalid', n == null); // não deu para ler: fica o último valor bom
    if (n == null) { el.setAttribute('aria-invalid', 'true'); return undefined; }
    return mudar(nome, n);
  }

  // ---------- o resultado (à direita) ----------
  const nomeDoGolpe = (g) => (g ? `${esc(g.nome)}${g.tipo ? ` <small>${tipo(g.tipo)}</small>` : ''}` : '—');
  function cartoes() {
    const { antes, depois, mudou } = resposta;
    return `<div class="pd-topo">
      <div class="pd-retrato">${icPkFluido([...(depois.looktypes ?? []), ltDoNome(depois.nome)])}${resposta.ficha.shiny ? icShiny() : ''}</div>
      <div class="pd-nome"><b translate="no">${esc(depois.nome)}</b><span>nível ${inteiro(depois.nivel)} <small>${depois.tipos.map((t) => `<span>${tipo(t)}</span>`).join(' / ')}</small></span>
        <span>nota <b>${dec(depois.nota)}</b> · poder no cartão <b>${inteiro(depois.poderDoCartao)}</b>${mudou ? ` ${variacao(mais(depois.poderDoCartao, antes.poderDoCartao))}` : ''}</span></div>
    </div>
    <div class="caca-resumo pd-modos">${MODOS.map(([k, n]) => `<div><span class="rotulo">${n}</span><b title="${inteiro(depois[k].poder)}">${compacto(depois[k].poder)}</b>
      <span class="rotulo">${mudou ? `hoje ${compacto(antes[k].poder)} ${variacao(mais(depois[k].poder, antes[k].poder))}` : k === 'pve' ? 'vale o nível inteiro' : `conta como nível ${inteiro(depois[k].nivel)}`}</span></div>`).join('')}</div>`;
  }
  const ABAS = {
    poder() {
      const d = resposta.depois;
      const linhas = STATS.map(([k, n]) => `<tr><td>${n}</td>${MODOS.map(([m]) => `<td class="n">${inteiro(d[m].stats[k])}</td>`).join('')}</tr>`);
      linhas.push(`<tr><td>Vida em combate</td>${MODOS.map(([m]) => `<td class="n">${inteiro(d[m].vida)}</td>`).join('')}</tr>`,
        `<tr><td>Nível que conta</td>${MODOS.map(([m]) => `<td class="n">${inteiro(d[m].nivel)}</td>`).join('')}</tr>`,
        `<tr><td>Golpe mais forte</td>${MODOS.map(([m]) => `<td class="n">${nomeDoGolpe(d[m].golpe)}</td>`).join('')}</tr>`);
      return `${tabela(['Status', ...MODOS.map(([, n]) => ({ t: n, n: true }))], linhas, '')}
      <p class="caca-nota">O poder é a conta do próprio jogo: dano por segundo do melhor golpe × vida × defesa. Compare sempre na mesma coluna, porque cada modo tem a sua escala.</p>
      <p class="caca-nota">No ginásio e no ranqueado, o nível acima de 150 conta menos. Na Guerra de Guildas, menos ainda.</p>
      <p class="caca-nota">Na caça, o tipo do selvagem também decide. Para a melhor hunt, use Onde caçar.</p>`;
    },
    niveis() {
      const base = resposta.depois;
      const max = Math.max(...resposta.niveis.map((l) => l.ginasio));
      const linhas = resposta.niveis.map((l) => `<tr class="${l.atual ? 'atual' : ''}"><td class="n"><button type="button" class="pd-ir" data-nivel="${l.nivel}" title="Simular neste nível">${inteiro(l.nivel)}</button></td>
        <td class="n">${inteiro(l.poderDoCartao)}</td><td class="n">${inteiro(l.vida)}</td>
        <td class="n">${compacto(l.pve)} ${l.atual ? '' : variacao(mais(l.pve, base.pve.poder))}</td>
        <td class="n">${compacto(l.ginasio)} ${l.atual ? '' : variacao(mais(l.ginasio, base.ginasio.poder))}<span class="pd-barra" aria-hidden="true"><i data-largura="${((l.ginasio / max) * 100).toFixed(1)}"></i></span></td>
        <td class="n">${compacto(l.guerra)} ${l.atual ? '' : variacao(mais(l.guerra, base.guerra.poder))}</td></tr>`);
      return `${tabela([{ t: 'Nível', n: true }, { t: 'Poder no cartão', n: true }, { t: 'Vida', n: true }, { t: 'Caça', n: true }, { t: 'Ginásio e ranqueado', n: true }, { t: 'Guerra', n: true }], linhas, '')}
      <p class="caca-nota">Clique num nível para simular nele. As porcentagens comparam com o nível marcado.</p>`;
    },
    rende() {
      const nomeStat = Object.fromEntries(STATS);
      const texto = (o) => (o.chave === 'nivel' ? `+${o.n} níveis` : o.chave === 'refino' ? `+${o.n} de refino em ${nomeStat[o.stat]}` : o.chave === 'zmove' ? `Z-Move de ${TIPO_PT[o.tipo] ?? o.tipo} ${o.fisico ? 'físico' : 'especial'}` : `${o.tipo === 'mega' ? 'Fazer Mega' : 'Evoluir'}: ${o.nome}`);
      const linhas = resposta.rende.map((o, i) => `<tr><td><button type="button" class="pd-ir" data-aplicar="${i}" title="Simular com esta mudança">${esc(texto(o))}</button></td>${MODOS.map(([m]) => `<td class="n">${variacao(o[m])}</td>`).join('')}</tr>`);
      return `${tabela(['Se você fizer', ...MODOS.map(([, n]) => ({ t: n, n: true }))], linhas, 'Nada para melhorar.')}
      <p class="caca-nota">Só entra o que dá para mudar neste pokémon. IV, qualidade, potência e shiny vêm de nascença.</p>
      <p class="caca-nota">Clique numa linha para juntar a mudança à simulação.</p>`;
    },
    golpes() {
      const linhas = resposta.golpes.map((g) => `<tr class="${g.tem ? '' : 'pd-falta'}"><td class="n">${inteiro(g.nivel)}</td><td><b translate="no">${esc(g.nome)}</b>${g.mesmoTipo ? ' <small title="Mesmo tipo do pokémon: dano ×1,5">×1,5</small>' : ''}</td><td>${tipo(g.tipo)}</td><td>${g.categoria === 'especial' ? 'Especial' : 'Físico'}</td><td class="n">${inteiro(g.poder)}</td><td class="n">${segundos(g.recargaS)}</td></tr>`);
      return `${tabela([{ t: 'Aprende no nível', n: true }, 'Golpe', 'Tipo', { t: 'Categoria', cede: true }, { t: 'Força', n: true }, { t: 'Recarga', n: true }], linhas, 'O catálogo do jogo não traz golpes desta espécie.')}
      <p class="caca-nota">A recarga já conta a Velocidade. Golpe do mesmo tipo do pokémon bate ×1,5.</p>`;
    },
    duelo() {
      const d = resposta.duelo;
      const op = lista.pokemons.filter((p) => String(p.id) !== String(quem.id)).map((p) => `<option value="${esc(p.id)}" translate="no">${esc(p.nome)} nv ${inteiro(p.nivel)}${p.shiny ? ' ✨' : ''}</option>`).join('');
      const lado = (x, nome) => `<div><span class="rotulo">${esc(nome)}</span><b>${chance(x.pct)}</b><span class="rotulo">poder ${compacto(x.poder)} · ${nomeDoGolpe(x.golpe)}${x.vantagem != null && x.vantagem !== 1 ? ` ×${dec(x.vantagem)}` : ''}</span></div>`;
      return `<label class="caca-campo pd-rival">Contra <select id="pd-rival"><option value="">escolha um pokémon seu</option>${op}</select></label>
      ${d ? `<div class="caca-resumo pd-duelo">${lado(d.voce, resposta.depois.nome)}${lado(d.rival, d.rival.nome)}</div><div class="pd-placar" aria-hidden="true"><i data-largura="${(d.voce.pct * 100).toFixed(1)}"></i></div>${d.comTipos ? '' : '<p class="caca-nota fica">Sem a tabela de tipos do jogo nesta conexão: a vantagem de tipo ficou de fora.</p>'}` : '<div class="caca-estado">Escolha o rival para ver a chance de cada um.</div>'}
      <p class="caca-nota">É a conta de 1 contra 1 que o jogo usa no ginásio: nível do ginásio, tipos e o melhor golpe de cada um. Posição no tabuleiro e time inteiro não entram.</p>`;
    },
  };
  function desenhar() {
    for (const b of $('poder-abas').querySelectorAll('[data-pd-aba]')) { const sim = b.dataset.pdAba === aba; b.setAttribute('aria-selected', String(sim)); b.tabIndex = sim ? 0 : -1; }
    const area = $('poder-resultado');
    if (!resposta?.ok) { por(area, `<div class="caca-estado">${esc(resposta?.erro ?? 'Calculando…')}</div>`); return; }
    $('poder-status').textContent = resposta.confere === false ? 'O jogo mostra números um pouco diferentes para este pokémon hoje: use a simulação para comparar, não como valor exato.' : '';
    por(area, `${cartoes()}${ABAS[aba]()}`);
    aplicarMedidas(area);
    if ($('pd-rival')) $('pd-rival').value = rival ?? '';
  }

  // ---------- cliques e teclas ----------
  $('poder-ficha').addEventListener('submit', (e) => e.preventDefault());
  $('poder-ficha').addEventListener('input', (e) => {
    if (e.target.id === 'pd-regua') return mudar('level', Number(e.target.value));
    if (e.target.id === 'pd-especie') {
      const alvo = lista.especies.find((x) => x.nome.toLowerCase() === e.target.value.trim().toLowerCase());
      if (alvo && alvo.id !== quem.speciesId) { // outra espécie com os mesmos valores, para comparar uma com a outra
        const resto = { ...mudancas };
        delete resto.speciesId;
        escolher({ id: null, speciesId: alvo.id }, resto);
      }
      return undefined;
    }
    return e.target.dataset.campo ? lerCampoDaFicha(e.target) : undefined;
  });
  $('poder-ficha').addEventListener('change', (e) => {
    if (e.target.id === 'pd-quem') escolher(e.target.value === LIVRE ? { id: null, speciesId: resposta?.ficha?.speciesId ?? lista.especies[0]?.id } : { id: e.target.value, speciesId: null });
    else if (e.target.id === 'pd-forma') mudar('speciesId', Number(e.target.value));
    else if (e.target.dataset.campo && resposta?.ok) acertarFicha();
  });
  $('poder-ficha').addEventListener('focusout', () => { if (resposta?.ok) setTimeout(() => { if (dialogo.open) acertarFicha(); }, 0); });
  $('poder-ficha').addEventListener('click', (e) => {
    const soma = e.target.closest('[data-soma]');
    if (soma && resposta?.ok) mudar('level', Math.max(1, resposta.ficha.level + Number(soma.dataset.soma)));
    if (e.target.closest('#pd-voltar')) { mudancas = {}; calcular(true); }
  });
  $('poder-resultado').addEventListener('change', (e) => { if (e.target.id === 'pd-rival') { rival = e.target.value || null; calcular(false); } });
  $('poder-resultado').addEventListener('click', (e) => {
    const nivel = e.target.closest('[data-nivel]');
    if (nivel) mudar('level', Number(nivel.dataset.nivel));
    const ap = e.target.closest('[data-aplicar]');
    if (!ap) return;
    const o = resposta.rende[Number(ap.dataset.aplicar)];
    const f = resposta.ficha;
    if (o.chave === 'nivel') mudar('level', f.level + o.n);
    else if (o.chave === 'refino') mudar(`refino.${o.stat}`, f.refino[o.stat] + o.n);
    else if (o.chave === 'zmove') { mudancas.tmFisico = o.fisico; mudar('tmElemental', o.tipo); } else {
      const alvo = resposta.formas.find((x) => x.nome === o.nome);
      if (alvo) { $('pd-forma').value = String(alvo.speciesId); mudar('speciesId', alvo.speciesId); }
    }
  });
  $('poder-abas').addEventListener('click', (e) => { const b = e.target.closest('[data-pd-aba]'); if (b) { aba = b.dataset.pdAba; desenhar(); } });
  $('poder-conta').addEventListener('change', () => carregar());
  $('poder-fechar').addEventListener('click', () => dialogo.close());
  dialogo.addEventListener('close', () => window.hub.sobreposicao(!!document.querySelector('dialog[open]')));

  window.paginar($('poder-resultado'), { dentro: true, fixos: '.pd-topo, .pd-modos' });
  window.paginar($('poder-ficha'), { dentro: true });
  window.abrirSimulador = abrir;
})();
