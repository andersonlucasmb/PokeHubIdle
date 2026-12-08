// Ponto de entrada: lê o cofre, liga as contas, abre o painel e cuida da memória.

import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { atualizarToken, lerContas } from './cofre.js';
import { PASTA_DADOS, carregarConfig } from './config.js';
import { Hub } from './hub.js';
import { criarPainel } from './painel.js';

const SAIR_PARA_RELIGAR = 75; // o iniciar.bat religa o hub quando recebe esse código

mkdirSync(PASTA_DADOS, { recursive: true });
const ARQUIVO_CONTAS = join(PASTA_DADOS, 'contas.json');
const ARQUIVO_LOG = join(PASTA_DADOS, 'hub.log');

function log(texto) {
  // Segurança: qualquer coisa com cara de token é apagada antes de ir para tela ou arquivo.
  const limpo = String(texto).replace(/("token"\s*:\s*")[^"]+/g, '$1***');
  const linha = `${new Date().toISOString()} ${limpo}`;
  console.log(linha);
  try { appendFileSync(ARQUIVO_LOG, `${linha}\n`); } catch { /* sem log em disco */ }
}

const config = carregarConfig();
const hub = new Hub({ config });
hub.on('log', log);
hub.on('token', ({ nick, token }) => {
  atualizarToken(ARQUIVO_CONTAS, nick, token);
  log(`${nick}: sessão renovada pelo servidor e guardada no cofre`);
});

const { servidor } = criarPainel(hub, config);
servidor.on('error', (erro) => {
  if (erro.code === 'EADDRINUSE') {
    // Uma cópia do hub já está aberta: duas cópias derrubariam as contas uma da outra.
    log(`O hub já está aberto (porta ${config.porta} ocupada). Use o painel: http://127.0.0.1:${config.porta}`);
    process.exit(0);
  }
  log(`Erro no painel: ${erro.message}`);
  process.exit(1);
});

servidor.listen(config.porta, config.host, () => {
  log(`Painel em http://127.0.0.1:${config.porta}`);
  let contas = [];
  try {
    contas = lerContas(ARQUIVO_CONTAS);
  } catch (erro) {
    log(`Não consegui abrir o cofre de contas: ${erro.message}`);
  }
  if (contas.length === 0) log('Nenhuma conta no cofre. Abra o hub com janela (iniciar.bat), aperte Adicionar conta e entre no PokeIdle; depois volte a este modo.');
  try {
    hub.carregar(contas);
    hub.iniciar();
  } catch (erro) {
    log(erro.message);
  }
  manterAcordado();
  if (config.abrirPainel && process.platform === 'win32') {
    spawn('cmd.exe', ['/c', 'start', '', `http://127.0.0.1:${config.porta}`], { windowsHide: true, stdio: 'ignore' }).unref();
  }
});

// Impede o Windows de suspender só enquanto o hub estiver aberto.
let acordado = null;
function manterAcordado() {
  if (!config.manterPcAcordado || process.platform !== 'win32') return;
  const script = `
$t = Add-Type -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);' -Name 'Acordado' -Namespace 'Hub' -PassThru
while ($true) { [void]$t::SetThreadExecutionState([uint32]"0x80000001"); Start-Sleep -Seconds 50 }`;
  acordado = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, stdio: 'ignore' });
  log('PC mantido acordado enquanto o hub estiver aberto (a tela pode apagar normalmente).');
}

// Memória: acima do limite, sai para ser religado limpo.
setInterval(() => {
  const mb = process.memoryUsage().rss / 1048576;
  if (mb > config.limiteMemoriaMB) {
    log(`Memória em ${Math.round(mb)} MB, acima de ${config.limiteMemoriaMB} MB: reiniciando limpo.`);
    encerrar(SAIR_PARA_RELIGAR);
  }
}, 60_000).unref();

function encerrar(codigo = 0) {
  hub.encerrar();
  try { acordado?.kill(); } catch { /* já fechado */ }
  servidor.close();
  setTimeout(() => process.exit(codigo), 300).unref();
}

process.on('SIGINT', () => { log('Encerrando o hub.'); encerrar(0); });
process.on('SIGTERM', () => encerrar(0));
process.on('uncaughtException', (erro) => {
  log(`Erro inesperado: ${erro.stack ?? erro.message}`);
  encerrar(SAIR_PARA_RELIGAR);
});
