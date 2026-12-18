// Relatório flutuante, modo mini (1.2): as contas separadas pela área onde estão farmando, e as colunas de
// drop que você escolheu ver. Sem Electron, para dar para testar.
//  - Boss: derrubou um boss nos últimos 10 min;
//  - Outland/Torre: a hunt atual é da Outland (ou da Torre);
//  - Hunt: o resto (inclui conta sem hunt conhecida).
import { ehHuntOutland } from './hunt/outland.js';

export const AREAS_FLUTUANTE = [['outland', 'Outland/Torre'], ['boss', 'Boss'], ['hunt', 'Hunt']];
export const COLUNAS_FLUTUANTE = [['shiny', 'Shiny vistos/capturados'], ['raros', 'Drops raros'], ['capturas', 'Capturas'], ['xp', 'XP por hora']];
const BOSS_RECENTE_MS = 10 * 60_000;

export function areaDaConta({ mapa = null, ultimoBossEm = 0, hunts = [], isOutlandPokeId = null, agora = Date.now() } = {}) {
  if (ultimoBossEm && agora - ultimoBossEm <= BOSS_RECENTE_MS) return 'boss';
  if (mapa && /outland|torre|tower/i.test(mapa)) return 'outland';
  const h = mapa ? hunts.find((x) => x.slug === mapa) : null;
  if (h && ehHuntOutland(h, isOutlandPokeId)) return 'outland';
  return 'hunt';
}

/** Colunas do mini: todas ligadas até você esconder alguma. */
export function normalizarColunas(c = {}) {
  return Object.fromEntries(COLUNAS_FLUTUANTE.map(([k]) => [k, c?.[k] !== false]));
}

/** Agrupa as contas por área, na ordem fixa (grupos vazios ficam de fora). */
export function agruparPorArea(contas = []) {
  return AREAS_FLUTUANTE.map(([area, nome]) => ({ area, nome, contas: contas.filter((c) => (c.area ?? 'hunt') === area) })).filter((g) => g.contas.length);
}
