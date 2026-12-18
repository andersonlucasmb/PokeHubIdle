// Relatório flutuante: janela pequena sempre por cima, ou uma faixa no canto. Só mostra números; um clique abre
// a tela certa do hub.
const $ = (id) => document.getElementById(id);
const num = (v) => (v == null ? '—' : Math.round(v).toLocaleString('pt-BR'));
const curto = (v) => (v == null ? '—' : v >= 1e6 ? `${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : v >= 1e4 ? `${Math.round(v / 1e3).toLocaleString('pt-BR')} mil` : num(v));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tema = new URLSearchParams(location.search).get('tema');
if (tema) document.documentElement.dataset.tema = tema;

let modo = 'janela';
function desenhar(d) {
  modo = d.modo === 'faixa' ? 'faixa' : 'janela';
  document.body.dataset.modo = modo;
  $('fl-modo').textContent = modo === 'faixa' ? '▢' : '▭';
  $('fl-modo').title = modo === 'faixa' ? 'Abrir como janela' : 'Encolher para uma faixa';
  $('fl-online').textContent = `${d.online} de ${d.contas.length} contas online`;
  // Colunas escolhidas em Preferências > Relatório (todas até você esconder alguma).
  const col = { shiny: true, raros: true, capturas: true, xp: true, ...(d.colunas ?? {}) };
  const linha = (c) => `<li><button type="button" class="fl-conta" data-alvo="${esc(c.nick)}">
    <span class="fl-ponto ${c.status === 'online' ? 'on' : c.status === 'pausada' ? 'espera' : 'off'}" aria-hidden="true"></span>
    <b>${esc(c.nick)}${c.principal ? ' ★' : ''}</b>
    ${col.shiny ? `<span class="fl-num" title="Shiny vistos / capturados nesta abertura">✦ ${num(c.shinyVistos)}/${num(c.shinyCapturados)}</span>` : ''}
    ${col.raros ? `<span class="fl-num" title="Drops raros nesta abertura (fragmentos)">◆ ${num(c.raros)}</span>` : ''}
    ${col.capturas ? `<span class="fl-num" title="Capturas nesta abertura">● ${num(c.capturas)}</span>` : ''}
    ${col.xp ? `<small>${c.xpH != null ? `${curto(c.xpH)} XP/h` : esc(c.rotulo ?? c.status)}</small>` : ''}
  </button></li>`;
  // Agrupado pela área de farm (Outland/Torre, Boss, Hunt) quando ligado; senão, a lista de sempre.
  $('fl-contas').innerHTML = (d.grupos
    ? d.grupos.map((g) => `<li class="fl-grupo"><span class="fl-area" data-area="${esc(g.area)}">${esc(g.nome)} <small>${g.contas.length}</small></span><ul>${g.contas.map(linha).join('')}</ul></li>`).join('')
    : d.contas.map(linha).join('')) || '<li class="fl-vazio">Nenhuma conta no hub.</li>';
  $('fl-twitch').textContent = num(d.pontos?.twitch);
  $('fl-kick').textContent = num(d.pontos?.kick);
  $('fl-ram').textContent = `${num(d.mb)} MB`;
  $('fl-atividade').textContent = d.atividade ? `Atividade (${d.atividade} nova${d.atividade > 1 ? 's' : ''})` : 'Atividade';
  const shV = d.contas.reduce((t, c) => t + (c.shinyVistos || 0), 0);
  const shC = d.contas.reduce((t, c) => t + (c.shinyCapturados || 0), 0);
  $('fl-faixa').innerHTML = `<button type="button" class="fl-faixa-bt" data-alvo="hub"><span>${d.online}/${d.contas.length} online</span><span>✦ ${num(shV)}/${num(shC)}</span><span>Twitch ${num(d.pontos?.twitch)}</span><span>Kick ${num(d.pontos?.kick)}</span><span>${num(d.mb)} MB</span></button>`;
}
window.flutuante.aoDados(desenhar);
document.addEventListener('click', (e) => {
  const alvo = e.target.closest('[data-alvo]');
  if (alvo) window.flutuante.abrir(alvo.dataset.alvo);
});
$('fl-atividade').addEventListener('click', () => window.flutuante.abrir('atividade'));
$('fl-fechar').addEventListener('click', () => window.flutuante.fechar());
$('fl-modo').addEventListener('click', () => window.flutuante.modo(modo === 'faixa' ? 'janela' : 'faixa'));
