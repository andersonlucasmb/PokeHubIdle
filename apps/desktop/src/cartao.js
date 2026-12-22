// Os números do cartão da conta (1.3, no estilo do print do Hubzy): drops raros da sessão, mochila, Treinador
// (bônus de XP, XP, Gold e abates com o valor por hora), tempo online e lucro. Sem tela: o hub e o app desenham.

// Drops raros que o cartão mostra sempre, na ordem do print (0 fica apagado).
export const DROPS_DO_CARTAO = [
  { id: 70000, nome: 'Boss Token', campo: 'bossTokens' },
  { id: 70011, nome: 'Chave', campo: 'fragChave' },
  { id: 70012, nome: 'Shiny', campo: 'fragShiny' },
  { id: 70013, nome: 'Bicicleta', campo: 'fragBicicleta' },
  { id: 70018, nome: 'Osso' },
];

const n = (v) => Number(v) || 0;
// Estoque baixo: dura menos de 2 h no gasto de agora.
const BAIXO_H = 2;

export function dadosDoCartao({ metricas = {}, ritmo = null, inv = null, bonus = null, custos = null, msOnline = 0 } = {}) {
  const drops = DROPS_DO_CARTAO.map((d) => ({ id: d.id, nome: d.nome, n: d.campo ? n(metricas.raros?.[d.campo]) : n(metricas.drops?.[d.id]) }));
  const item = (tipo) => (x) => ({ id: x.id, nome: x.nome, qtd: n(x.qtd), tipo, baixo: x.gastoH > 0 && x.qtd / x.gastoH < BAIXO_H });
  const mochila = inv ? [
    ...inv.bolas.filter((b) => b.qtd > 0).slice(0, 3).map(item('ball')),
    ...inv.pocoes.filter((p) => p.qtd > 0).slice(0, 2).map(item('item')),
    ...inv.revives.filter((p) => p.qtd > 0).slice(0, 2).map(item('item')),
  ] : [];
  const pct = (m) => Math.round((n(m) - 1) * 100);
  const selos = (bonus?.itens ?? []).filter((i) => i.quem !== 'pokemon' && i.mult > 1).slice(0, 3).map((i) => ({ nome: i.nome.replace(/ \(treinador\)$/, ''), pct: pct(i.mult) }));
  return {
    drops,
    mochila,
    treinador: {
      bonusPct: (bonus?.treinador ?? bonus?.tr) > 1 ? pct(bonus.treinador ?? bonus.tr) : null,
      selos,
      xp: n(metricas.xpTreinador), xpH: ritmo?.xpTreinadorH ?? null,
      ouro: n(metricas.ouro), ouroH: ritmo?.ouroH ?? null,
      abates: n(metricas.abates), abatesH: ritmo?.abatesH ?? null,
    },
    tempoMs: n(msOnline),
    lucro: custos ? n(custos.lucro) : null,
    lucroH: custos?.lucroH ?? null,
  };
}

/** Número curto para o celular: 20,6 mi · 878 mil · 1.078. */
export function curto(v) {
  const x = Number(v);
  if (!Number.isFinite(x)) return '—';
  const a = Math.abs(x);
  const f = (d, s) => `${(x / d).toLocaleString('pt-BR', { maximumFractionDigits: a / d < 100 ? 1 : 0 })} ${s}`;
  // Perto da virada, o arredondamento já é a unidade de cima (999.950 é 1 mi, não "1.000 mil").
  if (a >= 999.5e6) return f(1e9, 'bi');
  if (a >= 999.5e3) return f(1e6, 'mi');
  if (a >= 1e4) return f(1e3, 'mil');
  return Math.round(x).toLocaleString('pt-BR');
}

/** Tempo como no jogo: 166:49 (horas:minutos). */
export function horasMinutos(ms) {
  const min = Math.floor(n(ms) / 60_000);
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
}
