/* global window, document, ResizeObserver, MutationObserver, requestAnimationFrame, cancelAnimationFrame */
// Páginas no lugar da rolagem (1.3). Uma caixa de altura fixa (corpo de janela, coluna) mostra o que cabe e
// ganha "‹ 2 / 5 ›" embaixo quando não cabe tudo. Os blocos são os filhos da caixa.
// O que é do mesmo assunto fica na mesma página (1.6): uma live com os botões dela, um cartão, um título com tudo o que
// vem até o próximo título. Quem não cabe no resto da página vai inteiro para a próxima. Só se divide:
//   - o bloco mais alto que uma página inteira (pelos filhos dele);
//   - a lista ou tabela longa, com pelo menos 3 linhas de cada lado.
// O cabeçalho da tabela (thead) aparece em toda página da tabela. Um título ou uma barra de filtro nunca fica sozinho no
// fim da página, nem um botão ou uma nota sozinhos no começo da outra. Nada é recriado: só se esconde o que é de
// outra página (os ouvintes de clique continuam valendo). Refaz sozinho quando o conteúdo ou o tamanho muda.
(() => {
  const NAO_DIVIDE = new Set(['TR', 'LI', 'P', 'H1', 'H2', 'H3', 'H4', 'LABEL', 'SUMMARY', 'DT', 'DD', 'BUTTON', 'SELECT', 'INPUT', 'TEXTAREA', 'IMG', 'SVG', 'CANVAS', 'PRE', 'A', 'SPAN', 'B', 'SMALL', 'IFRAME', 'VIDEO']);
  const FORA = 'pg-fora';
  const COLA = 'h2, h3, h4, .conta-sub, .tabela-ferramentas, .reab-cabeca, .historico-barra, .caca-ordem, legend, [data-cola]';
  const TITULO = 'h2, h3, h4, .conta-sub, legend, [data-titulo]'; // abre um assunto: vale até o próximo título
  const COLA_ANTES = 'button, .botoes, .caca-nota, .dica-linha, [data-cola-antes]'; // botão ou nota: fica com o que vem antes
  const LISTA = 'table, tbody, ul, ol, [data-lista]';
  const MIN_LINHAS = 3; // de cada lado, quando uma lista que caberia inteira se divide
  // Filhos um embaixo do outro (ou em fileiras alinhadas, como uma grade): dá para cortar entre eles.
  const emPilha = (filhos) => {
    const l = [...filhos].sort((a, b) => a.cima - b.cima || a.baixo - b.baixo);
    return (l.length > 1 || !!l[0]?.filhos) && l.every((f, i) => i === 0 || f.cima >= l[i - 1].baixo - 2 || Math.abs(f.cima - l[i - 1].cima) < 2);
  };

  // Tira da página o bloco do fim, com o grupo inteiro dele e os títulos que ficariam sozinhos.
  const tirarUltimo = (pagina) => {
    const grupo = pagina.at(-1).bloco;
    const saiu = [pagina.pop()];
    while (pagina.length && ((grupo && pagina.at(-1).bloco === grupo) || pagina.at(-1).cola)) saiu.unshift(pagina.pop());
    return saiu;
  };

  // Escrever de novo o mesmo texto ou atributo também avisa o observador: isso não conta como mudança.
  const mesmoValor = (m) => {
    if (m.type === 'attributes') return m.oldValue === m.target.getAttribute(m.attributeName);
    if (m.type === 'characterData') return m.oldValue === m.target.data;
    const [a, b] = [m.removedNodes, m.addedNodes];
    return a.length === 1 && b.length === 1 && a[0].nodeType === 3 && b[0].nodeType === 3 && a[0].data === b[0].data;
  };

  class Paginador {
    constructor(el, { fixos = '', aoMudar = null, barra = null, base = false, dentro = false } = {}) {
      this.el = el;
      this.fixos = fixos;
      this.aoMudar = aoMudar;
      this.base = base; // caixa que encolhe num flex: a altura com tudo à mostra vira a base
      this.dentro = dentro; // a barra fica dentro da caixa (coluna da tela principal), no fim
      this.pagina = 0;
      this.paginas = [];
      this.unidades = [];
      this.divididos = [];
      this.pedido = 0;
      this.alturas = new Map(); // bloco da página à mostra -> altura
      this.medido = false; // já fez a primeira conta
      el.classList.add('paginado');
      el.paginador = this;
      this.barra = barra ?? document.createElement('nav');
      this.barra.className = 'paginador';
      this.barra.hidden = true;
      this.barra.setAttribute('aria-label', 'Páginas');
      this.barra.innerHTML = '<button type="button" class="pg-ant" aria-label="Página anterior" title="Página anterior">‹</button><span class="pg-num" aria-live="polite"></span><button type="button" class="pg-prox" aria-label="Próxima página" title="Próxima página">›</button>';
      if (!barra) { if (dentro) el.append(this.barra); else el.after(this.barra); }
      this.barra.querySelector('.pg-ant').addEventListener('click', () => this.mostrar(this.pagina - 1));
      this.barra.querySelector('.pg-prox').addEventListener('click', () => this.mostrar(this.pagina + 1));
      const pedir = () => this.pedir();
      new ResizeObserver(pedir).observe(el);
      new MutationObserver((lista) => { this.mudou(lista); }).observe(el, { childList: true, subtree: true, characterData: true, characterDataOldValue: true, attributes: true, attributeOldValue: true, attributeFilter: ['hidden', 'open', 'data-ocupada', 'data-sem-video', 'data-vazia'] });
      el.addEventListener('toggle', pedir, true);
      el.addEventListener('load', pedir, true);
      // Roda do mouse e PageUp/PageDown viram troca de página (não há rolagem para fazer).
      el.addEventListener('wheel', (e) => {
        if (this.paginas.length < 2 || e.ctrlKey || Math.abs(e.deltaY) < 30) return;
        const agora = Date.now();
        if (agora - (this.ultimaRoda ?? 0) < 350) return;
        this.ultimaRoda = agora;
        this.mostrar(this.pagina + (e.deltaY > 0 ? 1 : -1));
      }, { passive: true });
      el.addEventListener('keydown', (e) => {
        if (this.paginas.length < 2 || e.target.closest('input, textarea, select')) return;
        if (e.key === 'PageDown') { e.preventDefault(); this.mostrar(this.pagina + 1); }
        if (e.key === 'PageUp') { e.preventDefault(); this.mostrar(this.pagina - 1); }
      });
      this.pedir();
    }

    // Só refaz as páginas quando a mudança pode mexer nelas. O caso comum (um número que troca, uma contagem que anda,
    // várias vezes por segundo) não muda a altura do bloco: basta conferir se a página à mostra ainda cabe.
    mudou(lista) {
      const de = lista.filter((m) => !this.barra.contains(m.target) && !mesmoValor(m));
      if (!de.length || this.ocupado) return;
      const vistos = new Map();
      if (de.every((m) => this.semEfeito(m, vistos)) && this.el.scrollHeight <= this.el.clientHeight + 1) return;
      this.pedir();
    }

    // A mudança ficou dentro de um bloco que continua com a mesma altura?
    semEfeito(m, vistos) {
      if (m.type === 'attributes') return false;
      if (!this.paginas.length) return !this.base && this.medido; // cabe tudo: só importa se passar da altura
      const no = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      // Em outra página: nada muda à vista. A conta fica para quando a pessoa trocar de página.
      if (no && no !== this.el && no.closest(`.${FORA}`)) { this.atrasada = true; return true; }
      let n = no;
      while (n && n !== this.el && !this.alturas.has(n)) n = n.parentNode;
      if (!n || n === this.el) return false;
      if (!vistos.has(n)) vistos.set(n, n.offsetHeight === this.alturas.get(n));
      return vistos.get(n);
    }

    pedir() {
      if (this.ocupado) return;
      cancelAnimationFrame(this.pedido);
      this.pedido = requestAnimationFrame(() => this.refazer());
    }

    visivel(n) {
      if (n.hidden || n.classList.contains('paginador')) return false;
      const s = window.getComputedStyle(n);
      return s.display !== 'none' && s.position !== 'fixed' && s.position !== 'absolute';
    }

    refazer() {
      const el = this.el;
      if (!el.isConnected || !el.getClientRects().length) { this.barra.hidden = true; return; }
      this.ocupado = true;
      this.medido = true;
      this.atrasada = false;
      try {
        for (const x of el.querySelectorAll(`.${FORA}`)) x.classList.remove(FORA);
        this.barra.hidden = true;
        el.classList.remove('pg-rola');
        if (this.base) { el.style.flexBasis = ''; el.style.flexBasis = `${el.scrollHeight}px`; }
        el.scrollTop = 0;
        const sobra = el.scrollHeight - el.clientHeight;
        if (sobra <= 1) { this.paginas = []; this.barra.hidden = true; this.depois(); return; }
        this.barra.hidden = false;
        const s = window.getComputedStyle(el);
        const extra = this.dentro ? this.barra.getBoundingClientRect().height + (parseFloat(s.rowGap) || 6) : 0;
        const altura = el.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom) - extra;
        const topo = el.getBoundingClientRect().top + parseFloat(s.paddingTop) + (parseFloat(s.borderTopWidth) || 0);
        const fixosAltura = this.fixos ? [...el.querySelectorAll(this.fixos)].filter((x) => this.visivel(x)).reduce((t, x) => t + x.getBoundingClientRect().height, 0) : 0;
        const cheia = Math.max(140, (altura - fixosAltura - 8) * 0.92);
        let cabecalho = 0;
        // A árvore dos blocos. `cola`: título ou barra de filtro, que não pode ficar sozinho no fim da página.
        // `filhos`: o bloco pode ser dividido; é obrigatório só quando ele não cabe nem numa página inteira.
        const coletar = (pai) => {
          const lista = [];
          for (const n of pai.children) {
            if (!this.visivel(n) || (this.fixos && n.matches(this.fixos))) continue;
            const r = n.getBoundingClientRect();
            if (r.height < 1 && !n.children.length) continue;
            if (n.tagName === 'THEAD' || n.tagName === 'CAPTION') { cabecalho = Math.max(cabecalho, r.height); continue; }
            const no = { el: n, cima: r.top - topo, baixo: r.bottom - topo, cola: n.matches(COLA), titulo: n.matches(TITULO), proprio: !!n.querySelector(TITULO), atras: n.matches(COLA_ANTES), lista: n.matches(LISTA), filhos: null, cheio: r.height > cheia };
            if (r.height > 110 && !NAO_DIVIDE.has(n.tagName) && n.children.length) {
              const filhos = coletar(n);
              if (filhos.length && (no.cheio || emPilha(filhos))) no.filhos = filhos;
            }
            lista.push(no);
          }
          return lista;
        };
        const raiz = coletar(el);
        const emOrdem = (l) => [...l].sort((a, b) => a.cima - b.cima || a.baixo - b.baixo);
        // Um título e tudo o que vem até o próximo título (ou até um bloco com título próprio) viram um grupo (sem elemento próprio na página).
        const agrupar = (l) => {
          const saida = [];
          let grupo = null;
          for (const n of l) {
            if (n.titulo) { grupo = { el: null, cima: n.cima, baixo: n.baixo, filhos: [n], cola: false }; saida.push(grupo); } else if (n.proprio) { grupo = null; saida.push(n); } else if (grupo) { grupo.filhos.push(n); grupo.baixo = Math.max(grupo.baixo, n.baixo); } else saida.push(n);
          }
          for (const g of saida) if (!g.el) g.cheio = g.baixo - g.cima > cheia;
          return saida.map((g) => (!g.el && g.filhos.length === 1 ? g.filhos[0] : g));
        };
        // A lista que dá para dividir dentro do bloco: ele mesmo, ou o único conteúdo dele fora o título.
        const listaDe = (no) => {
          if (no.lista && no.filhos && !(no.filhos.length === 1 && no.filhos[0].lista)) return no;
          const dentro = (no.filhos ?? []).filter((f) => !f.cola);
          return dentro.length === 1 ? listaDe(dentro[0]) : null;
        };
        let cabe = altura - fixosAltura - cabecalho - 2;
        const montar = () => {
          this.divididos = [];
          const paginas = [];
          let atual = [];
          const topoDe = (l) => Math.min(...l.map((u) => u.cima));
          const abrir = (no) => {
            if (!no.el) return no.filhos;
            this.divididos.push(no);
            const f = emOrdem(no.filhos);
            if (no.lista && f.length > MIN_LINHAS) f.at(-1).ultima = true;
            return agrupar(f);
          };
          const fechar = () => {
            const solto = [];
            while (atual.length && atual.at(-1).cola) solto.unshift(atual.pop());
            if (atual.length) paginas.push(atual); else return solto.length ? (paginas.push(solto), []) : [];
            return solto;
          };
          const por = (u) => { if (u.el) { u.bloco = null; atual.push(u); } else for (const f of u.filhos) { f.bloco = u; atual.push(f); } };
          const fila = agrupar(emOrdem(raiz));
          while (fila.length) {
            const u = fila.shift();
            if ((u.cheio || u.baixo - u.cima > cabe) && u.filhos) { fila.unshift(...abrir(u)); continue; }
            const cima = atual.length ? Math.min(topoDe(atual), u.cima) : u.cima;
            if (!atual.length || u.baixo - cima <= cabe) { por(u); continue; }
            // Não coube. Lista longa: começa aqui se ficam linhas bastantes dos dois lados. O resto vai inteiro para a próxima.
            const lista = u.filhos ? listaDe(u) : null;
            // Mandar tudo para a próxima deixaria mais de metade desta em branco: a lista (com o título dela) começa aqui.
            const emBranco = Math.max(...atual.map((x) => x.baixo)) - topoDe(atual) < cabe * 0.5;
            if (emBranco && !lista && u.filhos?.some((f) => f.lista)) { fila.unshift(...abrir(u)); continue; }
            if (lista) {
              const aqui = lista.filhos.filter((f) => f.baixo - cima <= cabe).length;
              const soTitulo = atual.every((x) => x.cola); // sem dividir, o título ficaria sozinho nesta página
              const vazia = emBranco && aqui >= 1 && lista.filhos.length > 2;
              if (vazia || (aqui >= MIN_LINHAS && (soTitulo || lista.filhos.length - aqui >= MIN_LINHAS))) { fila.unshift(...abrir(u)); continue; }
            }
            // Um botão, uma nota ou a última linha não começa a página sozinho: o de antes desce junto.
            let junto = [];
            if ((u.atras || u.ultima) && !atual.at(-1).cola) {
              junto = tirarUltimo(atual);
              if (u.baixo - topoDe(junto) > cabe || atual.every((x) => x.cola)) { atual.push(...junto); junto = []; }
            }
            atual = [...fechar(), ...junto];
            fila.unshift(u);
            if (atual.length && u.baixo - topoDe(atual) > cabe) { // o título e o bloco juntos não cabem: o bloco se divide, ou o título fica
              if (u.filhos) { fila.shift(); fila.unshift(...abrir(u)); } else { paginas.push(atual); atual = []; }
            }
          }
          if (atual.length) paginas.push(atual);
          this.unidades = paginas.flat();
          return paginas;
        };
        // As margens e o recheio das caixas divididas não entram na conta acima: confere cada página e, se
        // alguma passar, monta de novo com um pouco menos de altura.
        const voltar = this.pagina;
        // Até onde vai o conteúdo da página à mostra (o scrollHeight nunca fica menor que a caixa).
        const fimDoConteudo = () => {
          const caixa = el.getBoundingClientRect();
          let fim = caixa.top;
          for (const x of [...this.unidades, ...this.divididos]) if (!x.el.classList.contains(FORA)) fim = Math.max(fim, x.el.getBoundingClientRect().bottom);
          return fim - caixa.top + parseFloat(s.paddingBottom);
        };
        let maisAlta = 0;
        for (let tentativa = 0; tentativa < 4; tentativa++) {
          for (const x of el.querySelectorAll(`.${FORA}`)) x.classList.remove(FORA);
          this.paginas = montar();
          if (this.paginas.length < 2) break;
          let passou = 0;
          maisAlta = 0;
          for (let p = 0; p < this.paginas.length; p++) {
            this.aplicar(p, false);
            if (this.paginas[p].length > 1) passou = Math.max(passou, el.scrollHeight - el.clientHeight);
            if (this.base) maisAlta = Math.max(maisAlta, fimDoConteudo());
          }
          if (passou <= 1) break;
          cabe -= passou + 4;
        }
        // Caixa que encolhe: fica só do tamanho da página mais alta (o resto da coluna volta para o vizinho).
        if (this.base && this.paginas.length > 1 && maisAlta > 0) el.style.flexBasis = `${Math.ceil(maisAlta + extra)}px`;
        if (this.paginas.length < 2) { this.paginas = []; this.barra.hidden = true; for (const x of el.querySelectorAll(`.${FORA}`)) x.classList.remove(FORA); el.classList.add('pg-rola'); this.depois(); return; }
        this.aplicar(Math.min(voltar, this.paginas.length - 1));
      } finally {
        this.ocupado = false;
      }
    }

    // Mostra só os blocos da página: um bloco dividido aparece se algum pedaço dele estiver nela.
    esconderFora() {
      const nesta = new Set(this.paginas[this.pagina]);
      for (const u of this.unidades) u.el.classList.toggle(FORA, !nesta.has(u));
      const tem = (no) => nesta.has(no) || (this.abertos.has(no) && no.filhos.some(tem));
      for (const d of this.divididos) d.el.classList.toggle(FORA, !tem(d));
    }

    aplicar(p, avisar = true) {
      this.pagina = Math.max(0, Math.min(p, this.paginas.length - 1));
      this.abertos = new Set(this.divididos);
      this.esconderFora();
      // Ainda passou (margens, uma imagem que carregou): o último bloco desce para a página seguinte.
      for (let n = 0; n < 6 && this.el.scrollHeight > this.el.clientHeight + 1 && this.paginas[this.pagina].length > 1; n++) {
        if (this.pagina + 1 >= this.paginas.length) this.paginas.push([]);
        const desta = this.paginas[this.pagina];
        const desce = tirarUltimo(desta);
        if (!desta.length) desta.push(...desce.splice(0, desce.length - 1)); // um grupo só, maior que a página: desce o fim dele
        this.paginas[this.pagina + 1].unshift(...desce);
        this.esconderFora();
      }
      // Um bloco que sozinho não cabe na página: deixa rolar só ele (último recurso).
      this.el.scrollTop = 0;
      this.el.classList.toggle('pg-rola', this.el.scrollHeight > this.el.clientHeight + 1);
      const num = `${this.pagina + 1} / ${this.paginas.length}`;
      if (this.barra.querySelector('.pg-num').textContent !== num) this.barra.querySelector('.pg-num').textContent = num;
      this.barra.querySelector('.pg-ant').disabled = this.pagina === 0;
      this.barra.querySelector('.pg-prox').disabled = this.pagina === this.paginas.length - 1;
      if (avisar) { this.alturas = new Map(this.paginas[this.pagina].map((u) => [u.el, u.el.offsetHeight])); this.depois(); }
    }

    mostrar(p) {
      if (!this.paginas.length) return;
      if (this.atrasada) { this.refazer(); if (!this.paginas.length) return; }
      this.ocupado = true;
      try { this.aplicar(p); } finally { this.ocupado = false; }
    }

    /** Vai para a página onde está `alvo` (um bloco ou algo dentro dele). */
    irPara(alvo) {
      if (!alvo) return;
      this.refazer();
      const p = this.paginas.findIndex((pg) => pg.some((u) => u.el === alvo || u.el.contains(alvo) || alvo.contains(u.el)));
      if (p >= 0) this.mostrar(p);
    }

    depois() {
      try { this.aoMudar?.(this); } catch { /* quem ouve não derruba as páginas */ }
    }
  }

  window.paginar = (el, opcoes) => (el ? el.paginador ?? new Paginador(el, opcoes) : null);
})();
