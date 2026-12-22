// Painel local: só texto e tabelas, em http://127.0.0.1:8377.
// Os botões só aceitam pedidos da própria página (cabeçalho com chave sorteada a cada abertura do hub).

import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';

const html = (chave) => `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PokeHubIdle</title>
<style>
 body{font:14px/1.45 system-ui,Segoe UI,Arial,sans-serif;margin:24px;color:#1d1d1f;background:#fafafa}
 h1{font-size:20px;margin:0 0 4px} .sub{color:#666;margin:0 0 16px}
 table{border-collapse:collapse;width:100%;background:#fff;margin:8px 0 20px}
 th,td{border-bottom:1px solid #e5e5e5;padding:6px 10px;text-align:left;vertical-align:top}
 th{background:#f2f2f2;font-weight:600} td.n{text-align:right;font-variant-numeric:tabular-nums}
 .ok{color:#137333;font-weight:600} .alerta{color:#b3261e;font-weight:600} .neutro{color:#8a6d00;font-weight:600}
 button{font:inherit;padding:4px 10px;margin-right:4px;cursor:pointer}
 #parar{background:#b3261e;color:#fff;border:0;padding:6px 14px;border-radius:4px}
 code{font-size:12px;color:#555}
</style></head><body>
<h1>PokeHubIdle</h1>
<p class="sub" id="sub">carregando…</p>
<p><button id="parar">Parar tudo</button> <button id="liberar">Liberar comandos</button></p>
<h2>Contas</h2>
<table><thead><tr><th>Conta</th><th>Situação</th><th>Mapa</th><th class="n">Abates/h</th><th class="n">XP treinador/h</th>
<th class="n">XP pokémon/h</th><th class="n">Ouro/h</th><th class="n">Capturas</th><th class="n">Shiny vistos / capturados</th>
<th class="n">Desmaios</th><th class="n">Quedas</th><th>Ações</th></tr></thead><tbody id="contas"></tbody></table>
<h2>Guardião (últimas decisões)</h2>
<table><thead><tr><th>Quando</th><th>Conta</th><th>Comando</th><th>Decisão</th><th>Motivo</th></tr></thead><tbody id="guardiao"></tbody></table>
<h2>Campos recebidos do servidor</h2>
<p class="sub">Lista de nomes (sem valores) para conferir o protocolo na primeira conexão.</p>
<div id="campos"></div>
<script>
const CHAVE=${JSON.stringify(chave)};
const fmt=(v)=>v==null?'—':Number(v).toLocaleString('pt-BR');
const esc=(s)=>String(s??'').replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function acao(caminho){await fetch(caminho,{method:'POST',headers:{'X-Hub-Chave':CHAVE}});atualizar();}
document.getElementById('parar').onclick=()=>acao('/api/parar-tudo');
document.getElementById('liberar').onclick=()=>acao('/api/liberar');
document.getElementById('contas').addEventListener('click',(ev)=>{const b=ev.target.closest('button[data-nick]');if(b)acao('/api/conta/'+encodeURIComponent(b.dataset.nick)+'/'+b.dataset.acao);});
function classe(s){return s==='online'?'ok':(['reconectando','conectando','pausada','aberta-em-outro-lugar'].includes(s)?'neutro':'alerta');}
async function atualizar(){
 const r=await fetch('/api/estado'); const e=await r.json();
 document.getElementById('sub').textContent='Aberto há '+e.minutos+' min · memória '+e.memoriaMB+' MB · '+
   (e.parado?'COMANDOS PARADOS':'comandos liberados')+' · protocolo conferido na versão '+e.versaoProtocolo;
 document.getElementById('contas').innerHTML=e.contas.map(c=>{const r=c.ritmo||{};const m=c.metricas;
  return '<tr><td>'+esc(c.nick)+'</td><td class="'+classe(c.status)+'">'+esc(c.rotulo)+(c.motivo?'<br><code>'+esc(c.motivo)+'</code>':'')+'</td>'+
  '<td>'+esc(c.mapa??'—')+'</td><td class="n">'+fmt(r.abatesH)+'</td><td class="n">'+fmt(r.xpTreinadorH)+'</td><td class="n">'+fmt(r.xpPokemonH)+'</td>'+
  '<td class="n">'+fmt(r.ouroH)+'</td><td class="n">'+fmt(m.capturas)+'</td><td class="n">'+fmt(m.shiniesVistos)+' / '+fmt(m.shinies)+'</td>'+
  '<td class="n">'+fmt(m.desmaios)+'</td><td class="n">'+fmt(c.quedas)+'</td>'+
  '<td><button data-nick="'+esc(c.nick)+'" data-acao="pausar">Pausar</button>'+
  '<button data-nick="'+esc(c.nick)+'" data-acao="retomar">Retomar</button></td></tr>';}).join('')||'<tr><td colspan="12">Nenhuma conta. Adicione pelo hub com janela (iniciar.bat, botão Adicionar conta).</td></tr>';
 document.getElementById('guardiao').innerHTML=e.guardiao.slice(0,15).map(g=>'<tr><td>'+esc(g.em.slice(11,19))+'</td><td>'+esc(g.nick)+'</td><td>'+esc(g.tipo)+'</td><td class="'+(g.ok?'ok':'alerta')+'">'+(g.ok?'liberado':'barrado')+'</td><td>'+esc(g.motivo)+'</td></tr>').join('')||'<tr><td colspan="5">Nenhum comando ainda.</td></tr>';
 document.getElementById('campos').innerHTML=e.contas.map(c=>'<p><b>'+esc(c.nick)+':</b> <code>'+esc(c.camposDoEstado.join(', ')||'ainda sem welcome')+'</code></p>').join('');
}
atualizar(); setInterval(atualizar,3000);
</script></body></html>`;

export function criarPainel(hub, { porta, host }) {
  const chave = randomBytes(24).toString('hex');
  const pagina = html(chave);

  const servidor = createServer((req, res) => {
    const responder = (codigo, corpo, tipo = 'application/json; charset=utf-8') => {
      res.writeHead(codigo, {
        'Content-Type': tipo,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'",
      });
      res.end(typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
    };

    // Só aceita o próprio endereço (barra páginas de fora que tentem falar com o painel).
    const hostOk = [`127.0.0.1:${porta}`, `localhost:${porta}`].includes(req.headers.host);
    if (!hostOk) return responder(403, { erro: 'host não permitido' });
    let url;
    try { url = new URL(req.url, `http://127.0.0.1:${porta}`); } catch { return responder(400, { erro: 'endereço inválido' }); }

    if (req.method === 'GET' && url.pathname === '/') return responder(200, pagina, 'text/html; charset=utf-8');
    if (req.method === 'GET' && url.pathname === '/api/estado') return responder(200, hub.estadoParaPainel());

    if (req.method === 'POST') {
      if (req.headers['x-hub-chave'] !== chave) return responder(403, { erro: 'pedido não veio do painel' });
      if (url.pathname === '/api/parar-tudo') { hub.pararTudo('botão Parar tudo'); return responder(200, { ok: true }); }
      if (url.pathname === '/api/liberar') { hub.liberar(); return responder(200, { ok: true }); }
      const m = url.pathname.match(/^\/api\/conta\/([^/]+)\/(pausar|retomar)$/);
      if (m) {
        let nick;
        try { nick = decodeURIComponent(m[1]); } catch { return responder(400, { erro: 'conta inválida' }); }
        const ok = hub.acaoConta(nick, m[2]);
        return responder(ok ? 200 : 404, { ok });
      }
    }
    return responder(404, { erro: 'não encontrado' });
  });

  return { servidor, chave };
}
