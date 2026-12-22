// Cofre das sessões. O token vale como senha da conta:
// no Windows ele é cifrado com a proteção de dados do próprio Windows (DPAPI, só o seu usuário abre)
// e nunca aparece na tela, em log ou em arquivo aberto.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const EH_WINDOWS = process.platform === 'win32';

function powershell(script, entrada) {
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    input: entrada, encoding: 'utf8', windowsHide: true, maxBuffer: 1024 * 1024,
  });
  if (r.status !== 0) throw new Error(`PowerShell falhou: ${(r.stderr || '').trim().slice(0, 200)}`);
  return r.stdout.trim();
}

const SCRIPT_CIFRAR = `
Add-Type -AssemblyName System.Security
$b = [Convert]::FromBase64String([Console]::In.ReadToEnd().Trim())
$c = [System.Security.Cryptography.ProtectedData]::Protect($b, $null, 'CurrentUser')
[Convert]::ToBase64String($c)`;

const SCRIPT_DECIFRAR = `
Add-Type -AssemblyName System.Security
$b = [Convert]::FromBase64String([Console]::In.ReadToEnd().Trim())
$c = [System.Security.Cryptography.ProtectedData]::Unprotect($b, $null, 'CurrentUser')
[Convert]::ToBase64String($c)`;

const modoTeste = () => process.env.HUB_COFRE_TESTE === '1';

// Fora do Windows, o cofre usa o chaveiro do sistema pelo Electron (safeStorage: GNOME Keyring, KWallet ou o
// Keychain do macOS). Sem chaveiro de verdade (o Electron cairia numa "senha" fixa), o hub não guarda o token.
let chaveiro = null;
export function usarChaveiroDoSistema(safeStorage) { chaveiro = safeStorage ?? null; }
function chaveiroSeguro() {
  if (!chaveiro?.isEncryptionAvailable?.()) return false;
  const tipo = chaveiro.getSelectedStorageBackend?.();
  return tipo !== 'basic_text' && tipo !== 'unknown';
}

export function cifrar(texto) {
  const b64 = Buffer.from(texto, 'utf8').toString('base64');
  if (EH_WINDOWS && !modoTeste()) return `dpapi:${powershell(SCRIPT_CIFRAR, b64)}`;
  if (modoTeste()) return `teste:${b64}`;
  if (chaveiroSeguro()) return `ss:${chaveiro.encryptString(texto).toString('base64')}`;
  throw new Error('Sem chaveiro do sistema para guardar a conta com segurança. No Linux, instale e abra o GNOME Keyring (ou KWallet) e tente de novo.');
}

export function decifrar(guardado) {
  if (guardado.startsWith('dpapi:')) {
    const b64 = powershell(SCRIPT_DECIFRAR, guardado.slice(6));
    return Buffer.from(b64, 'base64').toString('utf8');
  }
  if (guardado.startsWith('ss:')) {
    if (!chaveiro?.isEncryptionAvailable?.()) throw new Error('O chaveiro do sistema não está disponível para abrir as contas.');
    return chaveiro.decryptString(Buffer.from(guardado.slice(3), 'base64'));
  }
  if (guardado.startsWith('teste:') && modoTeste()) return Buffer.from(guardado.slice(6), 'base64').toString('utf8');
  throw new Error('Formato do cofre desconhecido.');
}

// contas.json guarda: [{ nick, dispositivo, token: "<cifrado>", adicionadaEm }]
export function lerContas(arquivo) {
  if (!existsSync(arquivo)) return [];
  const lista = JSON.parse(readFileSync(arquivo, 'utf8'));
  return lista.map((c) => ({ ...c, token: decifrar(c.token) }));
}

export function salvarConta(arquivo, { nick, token, dispositivo }) {
  mkdirSync(dirname(arquivo), { recursive: true });
  const lista = existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, 'utf8')) : [];
  // Entrar de novo numa conta troca o token no mesmo lugar da lista (a ordem das contas não muda).
  const nova = { nick, dispositivo, token: cifrar(token), adicionadaEm: new Date().toISOString() };
  const i = lista.findIndex((c) => c.nick.toLowerCase() === nick.toLowerCase());
  if (i >= 0) lista[i] = { ...nova, adicionadaEm: lista[i].adicionadaEm ?? nova.adicionadaEm, renovadoEm: nova.adicionadaEm };
  else lista.push(nova);
  escreverAtomico(arquivo, lista);
  return lista.length;
}

export function atualizarToken(arquivo, nick, token) {
  if (!existsSync(arquivo)) return;
  const lista = JSON.parse(readFileSync(arquivo, 'utf8'));
  const c = lista.find((x) => x.nick === nick);
  if (!c) return;
  c.token = cifrar(token);
  c.renovadoEm = new Date().toISOString();
  escreverAtomico(arquivo, lista);
}

function escreverAtomico(arquivo, dados) {
  const tmp = `${arquivo}.tmp`;
  writeFileSync(tmp, JSON.stringify(dados, null, 2), { mode: 0o600 });
  renameSync(tmp, arquivo);
}

// Tira a conta do cadastro (o token cifrado sai do disco). Devolve quantas ficaram.
export function removerConta(arquivo, nick) {
  if (!existsSync(arquivo)) return 0;
  const lista = JSON.parse(readFileSync(arquivo, 'utf8'));
  const resto = lista.filter((c) => c.nick.toLowerCase() !== String(nick).toLowerCase());
  if (resto.length !== lista.length) escreverAtomico(arquivo, resto);
  return resto.length;
}
