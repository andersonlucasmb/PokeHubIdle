/* global window, document, ResizeObserver, MutationObserver, requestAnimationFrame, cancelAnimationFrame */
// Páginas no lugar da rolagem (1.3). Uma caixa de altura fixa (corpo de janela, coluna) mostra o que cabe e
// ganha "‹ Anterior · 2 / 5 · Próxima ›" embaixo quando não cabe tudo. Os blocos são os filhos da caixa; um
// bloco mais alto que a página é dividido pelos filhos dele (seções, linhas de tabela, itens de lista). O
// cabeçalho da tabela (thead) aparece em toda página da tabela. Nada é recriado: só se esconde o que é de
// outra página (os ouvintes de clique continuam valendo). Refaz sozinho quando o conteúdo ou o tamanho muda.
(() => {
  const NAO_DIVIDE = new Set(['TR', 'LI', 'P', 'H1', 'H2', 'H3', 'H4', 'LABEL', 'SUMMARY', 'DT', 'DD', 'BUTTON', 'SELECT', 'INPUT', 'TEXTAREA', 'IMG', 'SVG', 'CANVAS', 'PRE', 'A', 'SPAN', 'B', 'SMALL', 'IFRAME', 'VIDEO']);
  const FORA = 'pg-fora';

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
      el.classList.add('paginado');
      el.paginador = this;
      this.barra = barra ?? document.createElement('nav');
      this.barra.className = 'paginador';
      this.barra.hidden = true;
      this.barra.setAttribute('aria-label', 'Páginas');
      this.barra.innerHTML = '<button type="button" class="pg-ant" aria-label="Página anterior">‹ Anterior</button><span class="pg-num" aria-live="polite"></span><button type="button" class="pg-prox" aria-label="Próxima página">Próxima ›</button>';
      if (!barra) { if (dentro) el.append(this.barra); else el.after(this.barra); }
      this.barra.querySelector('.pg-ant').addEventListener('click', () => this.mostrar(this.pagina - 1));
      this.barra.querySelector('.pg-prox').addEventListener('click', () => this.mostrar(this.pagina + 1));
      const pedir = () => this.pedir();
      new ResizeObserver(pedir).observe(el);
      new MutationObserver((lista) => { if (lista.some((m) => !this.barra.contains(m.target))) pedir(); }).observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'open', 'data-ocupada', 'data-sem-video', 'data-vazia'] });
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
        this.unidades = [];
        this.divididos = [];
        let cabecalho = 0;
        const coletar = (pai) => {
          for (const n of pai.children) {
            if (!this.visivel(n) || (this.fixos && n.matches(this.fixos))) continue;
            const r = n.getBoundingClientRect();
            if (r.height < 1 && !n.children.length) continue;
            if (n.tagName === 'THEAD' || n.tagName === 'CAPTION') { cabecalho = Math.max(cabecalho, r.height); continue; }
            const divide = r.height > Math.max(140, (altura - fixosAltura - 8) * 0.92) && !NAO_DIVIDE.has(n.tagName) && n.children.length > 0;
            if (divide) {
              const antes = this.unidades.length;
              coletar(n);
              if (this.unidades.length > antes) { this.divididos.push({ el: n, de: antes, ate: this.unidades.length }); continue; }
            }
            this.unidades.push({ el: n, cima: r.top - topo, baixo: r.bottom - topo });
          }
        };
        coletar(el);
        let cabe = altura - fixosAltura - cabecalho - 2;
        const ordem = this.unidades.map((u, i) => ({ ...u, i })).sort((a, b) => a.cima - b.cima || a.baixo - b.baixo);
        const montar = () => {
          const paginas = [];
          let atual = [];
          let cima = 0;
          for (const u of ordem) {
            if (!atual.length) { cima = u.cima; atual.push(u.i); continue; }
            if (u.baixo - cima <= cabe) atual.push(u.i);
            else { paginas.push(atual); atual = [u.i]; cima = u.cima; }
          }
          if (atual.length) paginas.push(atual);
          return paginas;
        };
        // As margens e o recheio das caixas divididas não entram na conta acima: confere cada página e, se
        // alguma passar, monta de novo com um pouco menos de altura.
        const voltar = this.pagina;
        // Até onde vai o conteúdo da página à mostra (o scrollHeight nunca fica menor que a caixa).
        const fimDoConteudo = () => {
          const caixa = el.getBoundingClientRect();
          let fim = caixa.top;
          for (const x of [...this.unidades.map((u) => u.el), ...this.divididos.map((d) => d.el)]) if (!x.classList.contains(FORA)) fim = Math.max(fim, x.getBoundingClientRect().bottom);
          return fim - caixa.top + parseFloat(s.paddingBottom);
        };
        let maisAlta = 0;
        for (let tentativa = 0; tentativa < 4; tentativa++) {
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

    aplicar(p, avisar = true) {
      this.pagina = Math.max(0, Math.min(p, this.paginas.length - 1));
      const nesta = new Set(this.paginas[this.pagina]);
      this.unidades.forEach((u, i) => u.el.classList.toggle(FORA, !nesta.has(i)));
      for (const d of this.divididos) {
        let algum = false;
        for (let i = d.de; i < d.ate; i++) if (nesta.has(i)) { algum = true; break; }
        d.el.classList.toggle(FORA, !algum);
      }
      // Ainda passou (margens, uma imagem que carregou): o último bloco desce para a página seguinte.
      for (let n = 0; n < 6 && this.el.scrollHeight > this.el.clientHeight + 1 && this.paginas[this.pagina].length > 1; n++) {
        const ultimo = this.paginas[this.pagina].pop();
        if (this.pagina + 1 >= this.paginas.length) this.paginas.push([]);
        this.paginas[this.pagina + 1].unshift(ultimo);
        this.unidades[ultimo].el.classList.add(FORA);
        for (const d of this.divididos) {
          let algum = false;
          for (const i of this.paginas[this.pagina]) if (i >= d.de && i < d.ate) { algum = true; break; }
          d.el.classList.toggle(FORA, !algum);
        }
      }
      // Um bloco que sozinho não cabe na página: deixa rolar só ele (último recurso).
      this.el.scrollTop = 0;
      this.el.classList.toggle('pg-rola', this.el.scrollHeight > this.el.clientHeight + 1);
      const num = `${this.pagina + 1} / ${this.paginas.length}`;
      if (this.barra.querySelector('.pg-num').textContent !== num) this.barra.querySelector('.pg-num').textContent = num;
      this.barra.querySelector('.pg-ant').disabled = this.pagina === 0;
      this.barra.querySelector('.pg-prox').disabled = this.pagina === this.paginas.length - 1;
      if (avisar) this.depois();
    }

    mostrar(p) {
      if (!this.paginas.length) return;
      this.ocupado = true;
      try { this.aplicar(p); } finally { this.ocupado = false; }
    }

    /** Vai para a página onde está `alvo` (um bloco ou algo dentro dele). */
    irPara(alvo) {
      if (!alvo) return;
      this.refazer();
      const i = this.unidades.findIndex((u) => u.el === alvo || u.el.contains(alvo) || alvo.contains(u.el));
      if (i < 0) return;
      const p = this.paginas.findIndex((pg) => pg.includes(i));
      if (p >= 0) this.mostrar(p);
    }

    depois() {
      try { this.aoMudar?.(this); } catch { /* quem ouve não derruba as páginas */ }
    }
  }

  window.paginar = (el, opcoes) => (el ? el.paginador ?? new Paginador(el, opcoes) : null);
})();
