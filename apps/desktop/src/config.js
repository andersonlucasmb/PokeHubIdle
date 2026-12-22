// Configuração do hub. Os valores podem ser trocados em dados/config.json.

import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Onde ficam contas (cifradas), preferências e históricos:
//  - aberto pelo iniciar.bat: a pasta dados/ ao lado do hub (como sempre foi);
//  - versão portátil: uma pasta "PokeIdle Hub - dados" ao lado do .exe;
//  - instalado: a pasta do usuário (Windows: %APPDATA%\PokeIdle Hub\dados; Linux: ~/.config/PokeIdle Hub/dados).
export function pastaDeDados({ env = process.env, raiz = RAIZ, plataforma = process.platform, casa = homedir() } = {}) {
  if (env.HUB_DADOS) return env.HUB_DADOS;
  if (env.PORTABLE_EXECUTABLE_DIR) return join(env.PORTABLE_EXECUTABLE_DIR, 'PokeIdle Hub - dados');
  if (/[\\/]app\.asar([\\/]|$)/.test(raiz)) {
    const base = plataforma === 'win32' ? (env.APPDATA ?? join(casa, 'AppData', 'Roaming'))
      : plataforma === 'darwin' ? join(casa, 'Library', 'Application Support')
      : (env.XDG_CONFIG_HOME ?? join(casa, '.config'));
    return join(base, 'PokeIdle Hub', 'dados');
  }
  return join(raiz, 'dados');
}
export const PASTA_DADOS = pastaDeDados();

export const PADRAO = {
  porta: 8377,
  // O painel só escuta no próprio PC.
  host: '127.0.0.1',
  url: 'wss://pokeidle.io',
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
  // Intervalo entre a entrada de uma conta e a próxima.
  intervaloEntreContasMs: 3000,
  // Acima disso o hub reinicia limpo (o iniciar.bat religa).
  limiteMemoriaMB: 200,
  // Impede o Windows de suspender enquanto o hub está aberto.
  manterPcAcordado: true,
  // Abre o painel no navegador quando o hub liga (só na primeira vez; ao religar sozinho, não).
  abrirPainel: process.env.HUB_RELIGADO !== '1',
  guardiao: { comandosPorMinuto: 10 },
};

export function carregarConfig() {
  const arquivo = join(PASTA_DADOS, 'config.json');
  if (!existsSync(arquivo)) return { ...PADRAO };
  const proprio = JSON.parse(readFileSync(arquivo, 'utf8'));
  return { ...PADRAO, ...proprio, guardiao: { ...PADRAO.guardiao, ...(proprio.guardiao ?? {}) } };
}
