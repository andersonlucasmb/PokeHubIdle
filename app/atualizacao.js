// Atualização automática da versão instalada (instalador do GitHub). Só funciona no hub instalado pelo
// instalador (.exe ou AppImage) e quando o repositório do GitHub está configurado em package.json
// ("build.publish"). A versão nova baixa em segundo plano, o hub avisa e ela é instalada quando você
// reinicia (ou fecha) o hub. O electron-updater confere o arquivo baixado pelo resumo SHA-512 publicado
// junto com a versão (latest.yml) antes de instalar.
// A versão portátil se atualiza com um clique: o hub baixa o portátil novo para a mesma pasta, confere o
// SHA-256 publicado pelo GitHub e abre a versão nova (src/atualizacao-portatil.js).
// O hub aberto pelo iniciar.bat (pelo código) não se atualiza: o hub avisa e mostra o link da página de versões.

import { app } from 'electron';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream, existsSync, readFileSync, renameSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { assetDoPortatil } from '../src/atualizacao-portatil.js';

const SEIS_HORAS = 6 * 3_600_000;

// Repositório configurado (owner/repo) ou null.
export function repositorioDoGitHub(pacote) {
  const p = pacote?.build?.publish;
  const lista = Array.isArray(p) ? p : p ? [p] : [];
  const gh = lista.find((x) => x?.provider === 'github' && x.owner && x.repo);
  return gh ? `${gh.owner}/${gh.repo}` : null;
}

export function lerPacote(raiz) {
  try { return JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8')); } catch { return null; }
}

// Compara "1.2.3" com "1.10.0": true se `nova` é maior.
export function versaoMaior(nova, atual) {
  const a = String(nova ?? '').replace(/^v/, '').split('.').map((x) => parseInt(x, 10) || 0);
  const b = String(atual ?? '').replace(/^v/, '').split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return false;
}

export class Atualizacao {
  constructor({ raiz, log = () => {} }) {
    this.log = log;
    this.pacote = lerPacote(raiz);
    this.repo = repositorioDoGitHub(this.pacote);
    this.versao = app.getVersion();
    // portátil: o electron-builder põe PORTABLE_EXECUTABLE_DIR; .bat: app não empacotado
    this.modo = !app.isPackaged ? 'bat' : process.env.PORTABLE_EXECUTABLE_DIR ? 'portatil' : 'instalado';
    this.estado = { situacao: this.repo ? 'parada' : 'sem-repo', versaoNova: null, pronta: false, erro: null, pagina: this.repo ? `https://github.com/${this.repo}/releases/latest` : null };
  }

  async iniciar() {
    if (!this.repo) return;
    if (this.modo === 'instalado') {
      const mod = await import('electron-updater').catch(() => null);
      const au = mod?.autoUpdater ?? mod?.default?.autoUpdater;
      if (!au) { this.estado.situacao = 'sem-modulo'; return; }
      this.au = au;
      au.autoDownload = true;
      au.autoInstallOnAppQuit = true;
      au.logger = null;
      au.on('update-available', (i) => { this.estado = { ...this.estado, situacao: 'baixando', versaoNova: i?.version ?? null }; this.log(`Atualização: versão ${i?.version} encontrada, baixando`); });
      au.on('update-not-available', () => { this.estado = { ...this.estado, situacao: 'em-dia' }; });
      au.on('update-downloaded', (i) => { this.estado = { ...this.estado, situacao: 'pronta', versaoNova: i?.version ?? this.estado.versaoNova, pronta: true }; this.log(`Atualização: versão ${i?.version} baixada e conferida; instala ao reiniciar`); });
      au.on('error', (e) => { this.estado = { ...this.estado, situacao: 'erro', erro: String(e?.message ?? e).slice(0, 160) }; });
    }
    await this.conferir();
    this.timer = setInterval(() => this.conferir().catch(() => {}), SEIS_HORAS);
  }

  async conferir() {
    if (!this.repo) return;
    if (this.au) { await this.au.checkForUpdates().catch((e) => { this.estado.erro = String(e?.message ?? e).slice(0, 160); }); return; }
    // portátil e .bat: só pergunta ao GitHub qual é a última versão publicada
    try {
      const r = await fetch(`https://api.github.com/repos/${this.repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'pokeidle-hub' } });
      if (!r.ok) return;
      const j = await r.json();
      this.release = j;
      const nova = String(j.tag_name ?? '').replace(/^v/, '');
      if (this.estado.situacao === 'portatil-pronta' || this.estado.situacao === 'baixando-portatil') return;
      this.estado = { ...this.estado, situacao: versaoMaior(nova, this.versao) ? 'disponivel' : 'em-dia', versaoNova: versaoMaior(nova, this.versao) ? nova : null };
      if (this.estado.situacao === 'disponivel') this.log(`Atualização: versão ${nova} publicada no GitHub (esta é a ${this.versao})`);
    } catch { /* sem rede */ }
  }

  // Versão portátil: baixa o .exe novo para a pasta do portátil de agora e confere o SHA-256 do GitHub.
  async baixarPortatil() {
    if (this.modo !== 'portatil' || this.estado.situacao !== 'disponivel' || !this.release) return { ok: false, motivo: 'nada para baixar' };
    const a = assetDoPortatil(this.release, this.repo);
    if (!a.ok) { this.estado = { ...this.estado, erro: a.motivo }; return a; }
    const pasta = process.env.PORTABLE_EXECUTABLE_DIR;
    const destino = join(pasta, a.nome);
    const parcial = `${destino}.parcial`;
    this.estado = { ...this.estado, situacao: 'baixando-portatil', progresso: 0, erro: null };
    this.log(`Atualização: baixando ${a.nome} do GitHub`);
    try {
      const r = await fetch(a.url, { redirect: 'follow', headers: { 'User-Agent': 'pokeidle-hub' } });
      if (!r.ok || !r.body) throw new Error(`download respondeu ${r.status}`);
      const total = Number(r.headers.get('content-length')) || a.tamanho || 0;
      const hash = createHash('sha256');
      let lidos = 0;
      const contar = new Transform({ transform: (pedaco, _c, cb) => { hash.update(pedaco); lidos += pedaco.length; if (total) this.estado.progresso = Math.min(99, Math.floor((lidos / total) * 100)); cb(null, pedaco); } });
      await pipeline(Readable.fromWeb(r.body), contar, createWriteStream(parcial));
      const resumo = hash.digest('hex');
      if (resumo !== a.sha256) throw new Error('o arquivo baixado não bate com o SHA-256 publicado no GitHub');
      if (existsSync(destino)) unlinkSync(destino);
      renameSync(parcial, destino);
      this.estado = { ...this.estado, situacao: 'portatil-pronta', progresso: 100, caminho: destino, arquivo: a.nome };
      this.log(`Atualização: ${a.nome} baixado e conferido (SHA-256), na mesma pasta do portátil`);
      return { ok: true };
    } catch (e) {
      try { if (existsSync(parcial)) unlinkSync(parcial); } catch { /* sem permissão */ }
      this.estado = { ...this.estado, situacao: 'disponivel', progresso: null, erro: String(e?.message ?? e).slice(0, 160) };
      this.log(`Atualização: não baixou a versão portátil (${this.estado.erro})`);
      return { ok: false, motivo: this.estado.erro };
    }
  }

  // Abre o portátil novo (já conferido) e fecha este.
  abrirPortatil() {
    if (this.estado.situacao !== 'portatil-pronta' || !this.estado.caminho || !existsSync(this.estado.caminho)) return false;
    this.log(`Atualização: abrindo ${this.estado.arquivo}`);
    spawn(this.estado.caminho, [], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => app.quit(), 500);
    return true;
  }

  instalarAgora() {
    if (!this.au || !this.estado.pronta) return false;
    this.log('Atualização: reiniciando para instalar');
    setImmediate(() => this.au.quitAndInstall(false, true));
    return true;
  }

  resumo() {
    const { caminho, ...estado } = this.estado; // o caminho no PC não vai para a tela
    return { versao: this.versao, modo: this.modo, repo: this.repo, ...estado };
  }

  encerrar() { clearInterval(this.timer); }
}
