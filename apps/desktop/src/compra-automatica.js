// Compra automática no Mercado da Comunidade: você cria a regra (o que comprar, o preço máximo e a quantidade)
// e o hub compra quando aparece um anúncio que cabe nela. Sem Electron, para dar para testar.
//
// Os Termos do PokeIdle (seção 5) permitem automação no Mercado, desde que ela não fure as travas do jogo nem
// sobrecarregue o servidor. Por isso:
//  - vem desligada, e só gasta ouro: Gemas e diamantes nunca;
//  - todo anúncio novo fica 2 min em retenção; o hub espera ela acabar, faz UM pedido e entra no mesmo sorteio de
//    quem joga na mão. Não insiste e não manda pedido antes da hora;
//  - as leituras são as da tela oficial e entram no mesmo ritmo do monitor (no máximo uma a cada 5 s no total);
//  - anúncio que o jogo recusou, ou que outro levou no sorteio, não é pedido de novo pelo mesmo preço;
//  - tem preço máximo e quantidade por regra, e reserva e limite de ouro por dia em cada conta;
//  - nunca compra de uma conta sua.

import { ESPERA_SORTEIO_MS } from './compras.js';
import { ehOutland, pedidoDaVitrine } from './mercado-potencial.js';

export const MAX_REGRAS = 15;
export const LER_A_CADA_MS = 30_000; // cada regra é conferida a cada 30 s: a retenção de 2 min dá tempo de sobra
export const ESPERA_LEITURA_MS = 30_000; // resposta lenta ainda é da regra: assim ela não cai no monitor
export const CONFERIR_MS = ESPERA_SORTEIO_MS + 20_000; // recusa sem o número do anúncio: segura a quantidade e o ouro até passar o tempo do sorteio
const MAX_ORDENS = 300;
const MAX_RECUSADOS = 1_000;
export const FOLGA_DA_LIBERACAO_MS = 150; // o pedido sai logo depois da liberação, nunca antes
export const ATRASO_MAXIMO_MS = 10_000; // PC que dormiu: passou disso, o anúncio é lido de novo
export const REVER_ANUNCIO_MS = 20_000;

export const CONFIG_PADRAO = Object.freeze({ ativo: false, ouroMaxPorDia: 1_000_000, reservaOuro: 1_000_000, regras: [] });

const inteiro = (v, min, max) => Math.min(max, Math.max(min, Math.floor(Number(v) || 0)));
const objeto = (v) => (v && typeof v === 'object' ? v : {});
const mesmo = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();
const diaDe = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Uma regra limpa, ou null se faltar o que comprar, a conta, o preço máximo ou a quantidade. */
export function normalizarRegra(bruta) {
  const r = objeto(bruta);
  const base = {
    id: /^r\d{1,9}$/.test(r.id) ? r.id : null,
    nick: String(r.nick ?? '').slice(0, 40),
    teto: inteiro(r.teto, 0, 1e15),
    qtd: inteiro(r.qtd, 0, 1_000_000),
    ligada: r.ligada !== false,
  };
  if (!base.nick || base.teto < 1 || base.qtd < 1) return null;
  if (r.tipo === 'pokemon') {
    const notaMin = Number(r.notaMin) > 0 ? Math.min(10, Math.round(Number(r.notaMin) * 100) / 100) : null;
    const x = { ...base, tipo: 'pokemon', shiny: r.shiny === true, p5: r.p5 === true, notaMin, semOutland: r.semOutland === true };
    return x.shiny || x.p5 || x.notaMin ? x : null; // sem filtro nenhum compraria qualquer pokémon barato
  }
  const itemId = inteiro(r.itemId, 0, 1e9);
  return itemId > 0 ? { ...base, tipo: 'item', itemId, nome: String(r.nome ?? '').slice(0, 60) || `Item ${itemId}` } : null;
}

export function normalizarConfig(bruta) {
  const c = objeto(bruta);
  const usados = new Set();
  let maior = 0;
  const regras = (Array.isArray(c.regras) ? c.regras : []).map(normalizarRegra).filter(Boolean).slice(0, MAX_REGRAS);
  for (const r of regras) if (r.id) maior = Math.max(maior, Number(r.id.slice(1)));
  maior = Math.max(maior, inteiro(c.ultimoId, 0, 1e9));
  for (const r of regras) { if (!r.id || usados.has(r.id)) r.id = `r${++maior}`; usados.add(r.id); }
  return {
    ativo: c.ativo === true,
    ouroMaxPorDia: inteiro(c.ouroMaxPorDia ?? CONFIG_PADRAO.ouroMaxPorDia, 0, 1e15),
    reservaOuro: inteiro(c.reservaOuro ?? CONFIG_PADRAO.reservaOuro, 0, 1e15),
    ultimoId: maior, // o número de uma regra apagada não volta (o contador dela é outro)
    regras,
  };
}

/** Nome da regra para a tela e o registro. */
export function nomeDaRegra(r) {
  if (r.tipo === 'item') return r.nome;
  return `Pokémon ${[r.shiny ? 'shiny' : null, r.p5 ? 'P5' : null, r.notaMin ? `nota ${String(r.notaMin).replace('.', ',')}+` : null, r.semOutland ? 'sem Outland' : null].filter(Boolean).join(', ')}`;
}

/**
 * Quantas unidades cabem: na regra, no anúncio, no ouro (menos a reserva) e no limite do dia.
 * Devolve { ok: true, qtd } ou { ok: false, motivo }.
 */
export function quantasComprar({ preco, disponivel, falta, ouro, reservaOuro, restanteDia }) {
  if (!(preco > 0)) return { ok: false, motivo: 'anúncio sem preço' };
  if (![disponivel, falta, ouro, reservaOuro, restanteDia].every(Number.isFinite)) return { ok: false, motivo: 'não deu para conferir os limites' };
  if (falta < 1) return { ok: false, motivo: 'completa' };
  const peloOuro = Math.floor(Math.max(0, ouro - reservaOuro) / preco);
  if (peloOuro < 1) return { ok: false, motivo: 'o ouro está na reserva que você marcou' };
  const peloDia = Math.floor(Math.max(0, restanteDia) / preco);
  if (peloDia < 1) return { ok: false, motivo: 'limite de ouro do dia atingido' };
  return { ok: true, qtd: Math.min(Math.max(1, disponivel), falta, peloOuro, peloDia) };
}

export class CompraAutomatica {
  constructor(salvo = {}, { agora = () => Date.now() } = {}) {
    this.agora = agora;
    this.config = normalizarConfig(salvo?.config);
    // Arquivo estragado ou mexido à mão não pode derrubar o hub nem afrouxar um limite: números sempre inteiros e >= 0.
    this.ordens = (Array.isArray(salvo?.ordens) ? salvo.ordens : []).filter((o) => o && Number.isInteger(o.n) && typeof o.regra === 'string' && typeof o.nick === 'string' && Number.isFinite(o.em))
      .map((o) => ({ ...o, qtd: inteiro(o.qtd, 1, 1e9), valor: inteiro(o.valor, 0, 1e15), estado: ['ok', 'nada', 'aberta', 'duvida', 'conferir'].includes(o.estado) ? o.estado : 'duvida' }));
    this.gastos = Object.fromEntries(Object.entries(objeto(salvo?.gastos)).map(([k, v]) => [k, inteiro(v, 0, 1e15)])); // 'conta|dia' -> ouro das ordens já resumidas
    this.recusados = new Map((Array.isArray(salvo?.recusados) ? salvo.recusados : []).filter((x) => Array.isArray(x) && Number(x[0]) > 0)); // id do anúncio -> preço que o jogo recusou
    this.comprados = Object.fromEntries(this.config.regras.map((r) => [r.id, inteiro(salvo?.comprados?.[r.id], 0, 1e9)]));
    this.fila = []; // itens com anúncio dentro do preço, esperando a leitura dos anúncios
    this.lidoEm = new Map(); // 'itens' ou id da regra de pokémon -> quando foi lido
    this.esperando = null; // { tipo, nick, regra, itemId, em }
    this.agendados = new Map(); // id do anúncio -> { regra, regras, anuncio, em }
    this.vistos = new Map(); // id do anúncio -> { em, preco }
    this.situacao = new Map(); // id da regra -> texto do que está segurando
    this.podar();
  }

  paraSalvar() { this.podar(); return { config: this.config, ordens: this.ordens, comprados: this.comprados, gastos: this.gastos, recusados: [...this.recusados] }; }

  // Guarda pouco sem perder conta: pedido em aberto ou em dúvida nunca sai, e o ouro das compras de hoje que saem
  // da lista continua somado no limite do dia.
  podar() {
    const agora = this.agora();
    const hoje = diaDe(agora);
    for (const k of Object.keys(this.gastos)) if (!k.endsWith(`|${hoje}`)) delete this.gastos[k];
    while (this.recusados.size > MAX_RECUSADOS) this.recusados.delete(this.recusados.keys().next().value);
    let sobra = this.ordens.length - MAX_ORDENS;
    if (sobra <= 0) return;
    const tirar = (serve) => { this.ordens = this.ordens.filter((o) => { if (sobra <= 0 || !serve(o)) return true; sobra--; if (o.estado === 'ok' && diaDe(o.em) === hoje) { const k = `${o.nick.toLowerCase()}|${hoje}`; this.gastos[k] = (Number(this.gastos[k]) || 0) + o.valor; } return false; }); };
    tirar((o) => (o.estado === 'nada' || (o.estado === 'conferir' && !this.aberta(o))) && agora - o.em > 10 * 60_000); // nos primeiros 10 min ainda pode chegar a correção
    tirar((o) => o.estado === 'ok');
  }

  salvarConfig(nova) {
    const antes = new Map(this.config.regras.map((r) => [r.id, r]));
    this.config = normalizarConfig({ ...nova, ultimoId: Math.max(this.config.ultimoId, inteiro(nova?.ultimoId, 0, 1e9)) });
    const ficam = new Set(this.config.regras.map((r) => r.id));
    for (const id of Object.keys(this.comprados)) if (!ficam.has(id)) delete this.comprados[id];
    for (const r of this.config.regras) this.comprados[r.id] ??= 0;
    // Mudou a regra (ou desligou): o que estava agendado por ela é avaliado de novo com os números novos.
    for (const [id, a] of this.agendados) if (!this.config.ativo || a.regras.some((x) => JSON.stringify(antes.get(x)) !== JSON.stringify(this.regra(x)))) { this.agendados.delete(id); this.vistos.delete(id); }
    this.situacao.clear();
    this.fila = [];
    return this.config;
  }

  regra(id) { return this.config.regras.find((r) => r.id === id) ?? null; }

  zerarContador(id) {
    if (!this.regra(id)) return;
    this.comprados[id] = 0;
    this.situacao.delete(id);
    // Você conferiu no jogo e mandou recomeçar: o pedido sem resposta para de segurar a quantidade (o ouro do dia, não).
    for (const o of this.ordens) if (o.regra === id && o.estado === 'duvida') o.liberada = true;
  }

  // Pedido sem resposta conta como gasto e como comprado: na dúvida, o hub nunca passa do que você marcou.
  // 'conferir' é a recusa que chegou sem dizer de qual anúncio: vale como em aberto até o prazo dela.
  aberta(o) { return o.estado === 'aberta' || o.estado === 'duvida' || (o.estado === 'conferir' && this.agora() < o.ate); }
  emVoo(regraId) { return this.ordens.filter((o) => o.regra === regraId && this.aberta(o) && !o.liberada).reduce((s, o) => s + o.qtd, 0); }
  falta(r) { return Math.max(0, r.qtd - (this.comprados[r.id] ?? 0) - this.emVoo(r.id)); }
  gastoHoje(nick) {
    const hoje = diaDe(this.agora());
    const resumido = Number(this.gastos[`${String(nick).toLowerCase()}|${hoje}`]) || 0;
    return this.ordens.filter((o) => mesmo(o.nick, nick) && diaDe(o.em) === hoje).reduce((s, o) => s + (o.estado === 'ok' || this.aberta(o) ? o.valor : 0), resumido);
  }
  /**
   * Ouro que o saldo da conta ainda não mostra: pedidos sem resposta e compras confirmadas depois do último saldo
   * que o jogo mandou (`saldoEm`).
   */
  reservado(nick, saldoEm = 0) {
    return this.ordens.filter((o) => mesmo(o.nick, nick) && (this.aberta(o) ? o.estado !== 'duvida' || o.em >= saldoEm || this.agora() - o.em < CONFERIR_MS : o.estado === 'ok' && (o.fimEm ?? 0) >= saldoEm)).reduce((s, o) => s + o.valor, 0);
  }

  ativas() { return this.config.ativo ? this.config.regras.filter((r) => r.ligada && this.falta(r) > 0) : []; }

  /** A próxima leitura do Mercado que as regras precisam, ou null. Quem chama cuida do ritmo e da conta. */
  proximaLeitura() {
    const agora = this.agora();
    if (this.esperando && agora - this.esperando.em < ESPERA_LEITURA_MS) return null;
    this.esperando = null;
    const ativas = this.ativas();
    if (!ativas.length) return null;
    while (this.fila.length) {
      const itemId = this.fila.shift();
      if (ativas.some((r) => r.tipo === 'item' && r.itemId === itemId)) return { tipo: 'item', itemId, msg: { t: 'market.item', itemId, moeda: 'gold' } };
    }
    const vencida = (k) => agora - (this.lidoEm.get(k) ?? 0) >= LER_A_CADA_MS;
    const vez = [
      ...(ativas.some((r) => r.tipo === 'item') ? [{ tipo: 'itens', k: 'itens', msg: { t: 'market.itens' } }] : []),
      ...ativas.filter((r) => r.tipo === 'pokemon').map((r) => ({ tipo: 'vitrine', k: r.id, regra: r.id, msg: pedidoDaRegra(r) })),
    ].filter((x) => vencida(x.k)).sort((a, b) => (this.lidoEm.get(a.k) ?? 0) - (this.lidoEm.get(b.k) ?? 0));
    return vez[0] ?? null;
  }

  /** A leitura saiu por esta conta. */
  leituraEnviada(leitura, nick) {
    const em = this.agora();
    if (leitura.k) this.lidoEm.set(leitura.k, em);
    this.esperando = { tipo: leitura.tipo, nick, regra: leitura.regra ?? null, itemId: leitura.itemId ?? null, em };
  }

  espera(tipo, nick) { return this.esperando?.tipo === tipo && this.esperando.nick === nick && this.agora() - this.esperando.em < ESPERA_LEITURA_MS; }

  /** Resumo do Mercado (menor preço de cada item): vai para a fila só o item com anúncio dentro do preço máximo. */
  receberResumo(resumo = {}) {
    if (this.esperando?.tipo === 'itens') this.esperando = null;
    this.lidoEm.set('itens', this.agora());
    for (const r of this.ativas()) {
      if (r.tipo !== 'item' || this.fila.includes(r.itemId)) continue;
      const menor = Number(resumo?.[r.itemId]?.minGold);
      if (menor > 0 && menor <= r.teto) this.fila.push(r.itemId);
    }
  }

  /** Anúncios de um item (market.item). `ctx`: { minhasContas, desvio } (desvio = relógio do PC menos o do jogo). */
  receberItem({ itemId, linhas, moeda = 'gold' }, ctx = {}) {
    if (this.esperando?.tipo === 'item') this.esperando = null;
    if (moeda !== 'gold') return;
    const regras = this.ativas().filter((r) => r.tipo === 'item' && r.itemId === Number(itemId));
    if (regras.length) this.avaliar(linhas, () => regras, ctx);
  }

  /** Vitrine de pokémon pedida por uma regra. `notaDe(ficha)` devolve a nota do jogo (ou null). */
  receberVitrine({ linhas }, ctx = {}) {
    const r = this.regra(this.esperando?.regra);
    this.esperando = null;
    if (!r) return;
    // O jogo já filtra; o hub confere de novo na ficha, para um filtro ignorado não virar compra errada. Valem todas as
    // regras de pokémon: com a conta de uma fora do ar, a outra pode comprar o mesmo anúncio.
    const regras = this.ativas().filter((x) => x.tipo === 'pokemon');
    this.avaliar(linhas, (a) => (a.tipo === 'pokemon' ? regras.filter((x) => servePokemon(x, a.ficha, ctx)) : []), ctx);
  }

  avaliar(linhas, regrasDe, { minhasContas = [], desvio = 0 } = {}) {
    const agora = this.agora();
    for (const [id, v] of this.vistos) if (agora - v.em > 10 * 60_000) this.vistos.delete(id);
    const lista = (Array.isArray(linhas) ? linhas : []).filter((a) => a && Number.isSafeInteger(Number(a.id)) && Number(a.id) > 0);
    for (const a of lista.sort((x, y) => Number(x.preco) - Number(y.preco))) {
      const id = Number(a.id);
      const preco = Number(a.preco);
      const agendado = this.agendados.get(id);
      if (agendado) {
        if (agendado.anuncio.preco === preco) continue;
        this.agendados.delete(id); // o vendedor mudou o preço na retenção: vale o de agora
      } else if (this.vistos.get(id)?.preco === preco && agora - this.vistos.get(id).em < REVER_ANUNCIO_MS) continue;
      if (!Number.isSafeInteger(preco) || preco < 1 || (a.moeda ?? 'gold') !== 'gold') continue;
      if (a.estado && a.estado !== 'aberto') continue;
      const vendedor = a.vendedor ?? a.vendedorNome ?? null;
      if (vendedor && [...minhasContas, ...this.config.regras.map((r) => r.nick)].some((n) => mesmo(n, vendedor))) continue;
      if (this.recusados.get(id) === preco) continue; // já pediu este anúncio e não levou: não insiste
      if (this.ordens.some((o) => o.anuncio === id && this.aberta(o))) continue;
      const servem = regrasDe(a).filter((r) => preco <= r.teto);
      const [regra] = servem;
      if (!regra) continue;
      if (!vendedor) { this.situacao.set(regra.id, 'o anúncio não diz quem vende: pode ser uma conta sua'); continue; }
      this.vistos.set(id, { em: agora, preco });
      const libera = Number(a.compravelEm) > 0 ? Number(a.compravelEm) + desvio + FOLGA_DA_LIBERACAO_MS : agora;
      this.agendados.set(id, {
        regra: regra.id, regras: servem.map((r) => r.id), em: Math.max(agora, libera),
        anuncio: { id, preco, moeda: 'gold', qtd: inteiro(a.qtd, 1, 1e9), vendedor, compravelEm: Number(a.compravelEm) || 0, nome: regra.tipo === 'item' ? regra.nome : nomeDoPokemon(a.ficha) },
      });
    }
  }

  /** Quanto falta (ms) para o próximo pedido sair, ou null. */
  proximoEm() {
    const t = [...this.agendados.values()].map((a) => a.em);
    return t.length ? Math.max(0, Math.min(...t) - this.agora()) : null;
  }

  /**
   * Faz os pedidos cuja hora chegou. `minhasContas`: conferidas de novo, porque uma conta pode ter entrado no hub
   * durante a retenção. `contaDe(nick)` devolve { motivo } ou { ouro, saldoEm }; `enviar({ nick, anuncio, qtd, regra })`
   * devolve { ok, n } (n = número no registro de compras) ou { ok: false, motivo, tentar }.
   */
  disparar({ contaDe, enviar, minhasContas = [] }) {
    const agora = this.agora();
    const feitos = [];
    for (const [id, a] of [...this.agendados].sort((x, y) => x[1].em - y[1].em || x[1].anuncio.preco - y[1].anuncio.preco)) {
      if (a.em > agora) continue;
      const regras = a.regras.map((x) => this.regra(x)).filter((x) => x?.ligada && a.anuncio.preco <= x.teto);
      if (!this.config.ativo || !regras.length || agora - a.em > ATRASO_MAXIMO_MS || minhasContas.some((n) => mesmo(n, a.anuncio.vendedor))) { this.agendados.delete(id); this.vistos.delete(id); continue; }
      // A primeira regra que pode comprar agora; se nenhuma puder, cada uma fica com o seu motivo.
      let r = null;
      let q = null;
      for (const x of regras) {
        const conta = contaDe(x.nick);
        const y = conta.motivo ? { ok: false, motivo: conta.motivo } : quantasComprar({
          preco: a.anuncio.preco, disponivel: a.anuncio.qtd, falta: this.falta(x), ouro: conta.ouro - this.reservado(x.nick, conta.saldoEm),
          reservaOuro: this.config.reservaOuro, restanteDia: this.config.ouroMaxPorDia - this.gastoHoje(x.nick),
        });
        if (!y.ok && y.motivo !== 'completa') this.situacao.set(x.id, y.motivo);
        if (y.ok || !r) { r = x; q = y; }
        if (y.ok) break;
      }
      const d = q.ok ? enviar({ nick: r.nick, anuncio: a.anuncio, qtd: q.qtd, regra: r }) : q;
      if (!d.ok && d.tentar) continue; // o ritmo segurou: tenta no próximo segundo, até o atraso máximo
      this.agendados.delete(id);
      if (!d.ok) { if (d.motivo !== 'completa') this.situacao.set(r.id, d.motivo); feitos.push({ ok: false, regra: r, anuncio: a.anuncio, motivo: d.motivo }); continue; }
      this.situacao.delete(r.id);
      this.ordens.push({ n: d.n, regra: r.id, nick: r.nick, anuncio: id, qtd: q.qtd, valor: q.qtd * a.anuncio.preco, em: agora, estado: 'aberta' });
      feitos.push({ ok: true, regra: r, anuncio: a.anuncio, qtd: q.qtd });
    }
    return feitos;
  }

  /** O registro de compras mudou de estado (a resposta do jogo chegou, ou o prazo venceu). true = mexeu numa regra. */
  aoFechar(registro) {
    const o = this.ordens.find((x) => x.n === registro?.n && x.estado !== 'ok');
    if (!o) return false;
    const { estado } = registro;
    if (estado === 'sorteio') { // a recusa sem número não era deste: volta a valer como pedido em aberto
      if (o.estado !== 'conferir') return false;
      o.estado = 'aberta';
      this.recusados.delete(o.anuncio);
      return true;
    }
    if (estado === 'comprada') { // vale até depois de uma recusa: quem manda é a confirmação do jogo
      o.estado = 'ok';
      o.fimEm = this.agora();
      this.recusados.delete(o.anuncio);
      if (this.regra(o.regra)) this.comprados[o.regra] = (this.comprados[o.regra] ?? 0) + o.qtd;
    } else if (estado === 'sem-resposta') o.estado = 'duvida';
    else if (['perdeu', 'recusada', 'nada', 'codigo'].includes(estado)) {
      if (registro.semId) { o.estado = 'conferir'; o.ate = this.agora() + CONFERIR_MS; } else o.estado = 'nada';
      this.recusados.set(o.anuncio, o.valor / o.qtd);
    } else return false;
    if (estado === 'codigo') this.situacao.set(o.regra, 'a conta pede o código de duas etapas em cada compra: desligue no jogo ou compre por lá');
    return true;
  }

  /** O que a tela mostra de cada regra. */
  resumo() {
    return this.config.regras.map((r) => {
      const agendado = [...this.agendados.values()].filter((a) => a.regra === r.id).sort((a, b) => a.em - b.em)[0];
      const comprados = this.comprados[r.id] ?? 0;
      const estado = !r.ligada ? 'pausada' : comprados >= r.qtd ? 'completa' : !this.config.ativo ? 'desligada' : agendado ? 'agendada' : this.ordens.some((o) => o.regra === r.id && o.estado === 'duvida' && !o.liberada) && this.falta(r) < 1 ? 'conferir' : this.situacao.has(r.id) ? 'parada' : 'procurando';
      return { ...r, rotulo: nomeDaRegra(r), comprados, emVoo: this.emVoo(r.id), estado, motivo: estado === 'parada' ? this.situacao.get(r.id) : null, agendadoEm: agendado?.em ?? null, preco: agendado?.anuncio.preco ?? null };
    });
  }
}

const nomeDoPokemon = (f) => `${f?.shiny ? 'Shiny ' : ''}${String(f?.nome ?? f?.name ?? 'pokémon').slice(0, 40)}${Number(f?.level) ? ` nível ${Number(f.level)}` : ''}`;

/** A ficha do anúncio cabe em TODOS os filtros da regra? */
export function servePokemon(r, ficha, { notaDe = () => null } = {}) {
  if (!ficha) return false;
  if (r.shiny && ficha.shiny !== true && ficha.shiny !== 1) return false;
  if (r.p5 && !(Number(ficha.potencia) >= 5)) return false;
  if (r.semOutland && ehOutland(ficha.speciesId)) return false;
  if (r.notaMin) { const n = notaDe(ficha); if (!(n >= r.notaMin - 1e-9)) return false; }
  return true;
}

// A mesma consulta da vitrine que a tela oficial faz, com os filtros dela: só em ouro, até o preço máximo.
export function pedidoDaRegra(r) {
  return {
    ...pedidoDaVitrine(0, { moeda: 'gold', soShiny: r.shiny, notaMin: r.notaMin ?? '', outland: r.semOutland ? 'sem' : '' }),
    criterios: [], soP5: r.p5, precoMax: String(r.teto),
  };
}
