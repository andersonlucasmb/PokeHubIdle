// Regras da tela do jogo que não dependem de janela: o modo em que ela abre e o zoom dos quadros lado a lado.

// Como a tela do jogo abre (1.3): ULTRA Economia (só uma caixa com os números, a cada 10 s), Economia (sem
// cena) ou como o próprio jogo deixou. São as mesmas chaves que o jogo grava em Configurações > Desempenho.
// 'cena': o jogo desenhado por inteiro (os quadros lado a lado, para ver as caças), mesmo que a tela única abra em ULTRA.
export function chavesDoModo(modo) {
  if (modo === 'cena') return "localStorage.setItem('cfg-ultra','0');localStorage.setItem('cfg-economia','0');";
  if (modo === 'ultra') return "localStorage.setItem('cfg-ultra','1');localStorage.setItem('cfg-economia','0');";
  if (modo === 'economia') return "localStorage.setItem('cfg-ultra','0');localStorage.setItem('cfg-economia','1');";
  return '';
}

// Zoom de cada jogo quando as contas aparecem lado a lado: o quadro é menor que a tela, então o jogo encolhe junto
// (automático), até o tamanho padrão do jogo. Com um valor escolhido, vale ele.
export const ZOOM_MIN = 0.3;
export function zoomDoQuadro(largura, escolhido = 0, padrao = 1) {
  if (escolhido > 0) return Math.min(1.5, Math.max(ZOOM_MIN, escolhido));
  const v = Math.round((Number(largura) || 0) / 1400 * 20) / 20;
  return Math.min(Math.max(ZOOM_MIN, padrao), Math.max(ZOOM_MIN, v));
}
