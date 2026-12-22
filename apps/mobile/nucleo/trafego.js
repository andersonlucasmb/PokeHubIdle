// Quanto o jogo manda para cada conta (1.3): mensagens e KB por minuto nos últimos 10 min, e os tipos que mais
// chegam. Serve para comparar a conexão leve com e sem o aviso de economia (cliente.economia).
const JANELA_MIN = 10;

export function novoTrafego() {
  return { minutos: new Map() };
}

/** Anota uma mensagem que chegou (tipo e tamanho em bytes). */
export function contarMensagem(tr, tipo, bytes, agora = Date.now()) {
  const min = Math.floor(agora / 60_000);
  let b = tr.minutos.get(min);
  if (!b) {
    b = { n: 0, bytes: 0, tipos: {} };
    tr.minutos.set(min, b);
    for (const k of tr.minutos.keys()) if (k < min - JANELA_MIN) tr.minutos.delete(k); // o minuto atual e os 10 completos antes dele
  }
  b.n++;
  b.bytes += bytes || 0;
  const t = typeof tipo === 'string' ? tipo.slice(0, 24) : '?';
  b.tipos[t] = (b.tipos[t] ?? 0) + 1;
}

/** Média por minuto dos minutos completos da janela (o minuto atual fica de fora). */
export function resumoDoTrafego(tr, agora = Date.now()) {
  const atual = Math.floor(agora / 60_000);
  const completos = [...tr.minutos.entries()].filter(([k]) => k < atual && k > atual - 1 - JANELA_MIN).map(([, b]) => b);
  if (!completos.length) return null;
  const soma = completos.reduce((s, b) => ({ n: s.n + b.n, bytes: s.bytes + b.bytes }), { n: 0, bytes: 0 });
  const tipos = {};
  for (const b of completos) for (const [t, n] of Object.entries(b.tipos)) tipos[t] = (tipos[t] ?? 0) + n;
  const minutos = completos.length;
  return {
    minutos,
    porMin: Math.round(soma.n / minutos),
    kbPorMin: Math.round(soma.bytes / 1024 / minutos * 10) / 10,
    tipos: Object.entries(tipos).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t, n]) => ({ t, porMin: Math.round(n / minutos) })),
  };
}
