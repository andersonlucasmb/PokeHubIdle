// Planejador de nível: quanto XP falta e quando chega, para o treinador ou o pokémon.
//
// Curva do jogo (XP total para chegar ao nível n), achada nos números do próprio estado em 25/11:
// 50/3 · (n−1) · (n² − 5n + 12). Ajustada só com o Charizard (níveis 750 a 753), ela acertou exatamente o
// treinador nos níveis 803 e 804: a curva é a mesma para os dois. Nível 1 = 0 XP, nível 2 = 100 XP.

export function xpParaNivel(n) {
  const k = Math.floor(Number(n));
  if (!(k >= 1)) return 0;
  return Math.round((50 * (k - 1) * (k * k - 5 * k + 12)) / 3);
}

// Confere a curva contra o que o jogo mandou (começo e fim do nível atual). Se não bater, o hub não usa.
export function curvaConfere(nivel, xpNivel, xpProximo) {
  if (!(nivel >= 1) || xpNivel == null || xpProximo == null) return false;
  return xpParaNivel(nivel) === Number(xpNivel) && xpParaNivel(nivel + 1) === Number(xpProximo);
}

/**
 * Quando chega no nível alvo.
 *  xpAtual: XP total agora · nivelAlvo · xpH: ritmo agora (com os bônus ativos)
 *  bonus: [{ nome, mult, ate }] dos bônus que valem para quem sobe (os que têm fim mudam o ritmo quando acabam)
 * Devolve { xpFalta, horasRitmoAtual, horas, chegaEm, trechos: [{ ate, ritmo, nome }] }.
 */
export function planejarNivel({ xpAtual, nivelAlvo, xpH, bonus = [], agora = Date.now() }) {
  const alvo = xpParaNivel(nivelAlvo);
  const xpFalta = Math.max(0, alvo - Number(xpAtual || 0));
  if (xpFalta === 0) return { xpFalta: 0, horasRitmoAtual: 0, horas: 0, chegaEm: agora, trechos: [] };
  if (!(xpH > 0)) return { xpFalta, horasRitmoAtual: null, horas: null, chegaEm: null, trechos: [] };
  const fins = bonus.filter((b) => b.ate && b.ate > agora && b.mult > 1).sort((a, b) => a.ate - b.ate);
  let t = agora;
  let ritmo = xpH;
  let resta = xpFalta;
  const trechos = [];
  for (const b of fins) {
    const ganho = (ritmo * (b.ate - t)) / 3_600_000;
    if (ganho >= resta) break;
    resta -= ganho;
    t = b.ate;
    ritmo /= b.mult;
    trechos.push({ ate: b.ate, nome: b.nome, ritmo });
  }
  t += (resta / ritmo) * 3_600_000;
  return { xpFalta, horasRitmoAtual: xpFalta / xpH, horas: (t - agora) / 3_600_000, chegaEm: Math.round(t), trechos };
}
