// Teste de desempenho (HUB_TESTE_DESEMPENHO=arquivo.json, em modo demonstração):
//  1. processador e memória de cada parte com a janela à vista e escondida;
//  2. memória ao longo do tempo com eventos chegando sem parar (vazamento);
//  3. atraso do núcleo (quanto um temporizador de 100 ms atrasa).
import { app } from 'electron';
import { writeFileSync } from 'node:fs';

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export async function rodarTesteDesempenho(janela, { arquivo, minutos = 6 }) {
  const wc = janela.webContents;
  const naTela = (codigo) => wc.executeJavaScript(`(async () => { ${codigo} })()`, true);
  let atrasoMax = 0;
  let atrasos = [];
  let ultimo = Date.now();
  const relogio = setInterval(() => { const a = Date.now() - ultimo - 100; atrasos.push(Math.max(0, a)); atrasoMax = Math.max(atrasoMax, a); ultimo = Date.now(); }, 100);
  const metrica = () => {
    const m = app.getAppMetrics();
    const soma = (tipo, campo) => m.filter((x) => x.type === tipo).reduce((t, x) => t + (campo === 'cpu' ? x.cpu.percentCPUUsage : (x.memory?.workingSetSize ?? 0) / 1024), 0);
    return { cpuNucleo: soma('Browser', 'cpu'), cpuTela: soma('Tab', 'cpu'), cpuGpu: soma('GPU', 'cpu'), memNucleoMB: soma('Browser', 'mem'), memTelaMB: soma('Tab', 'mem'), heapNucleoMB: process.memoryUsage().heapUsed / 1048576 };
  };
  const tela = () => naTela('return { heapMB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null, nos: document.getElementsByTagName("*").length, atualizacoes: window.__atualizacoes ?? 0 };');
  const fase = async (nome, ms) => {
    const amostras = [];
    atrasos = [];
    app.getAppMetrics(); // a primeira leitura de processador zera a conta
    const fim = Date.now() + ms;
    while (Date.now() < fim) { await esperar(5000); amostras.push(metrica()); }
    const media = (c) => amostras.reduce((t, a) => t + a[c], 0) / amostras.length;
    atrasos.sort((a, b) => a - b);
    return { nome, cpuNucleo: media('cpuNucleo'), cpuTela: media('cpuTela'), cpuGpu: media('cpuGpu'), memNucleoMB: media('memNucleoMB'), memTelaMB: media('memTelaMB'), atrasoMedianoMs: atrasos[Math.floor(atrasos.length / 2)] ?? 0, atrasoP99Ms: atrasos[Math.floor(atrasos.length * 0.99)] ?? 0 };
  };
  // Tamanho do que o núcleo manda para a janela (por canal), para achar estado grande demais.
  const envios = {};
  const enviarOriginal = wc.send.bind(wc);
  wc.send = (canal, ...args) => {
    try { const n = JSON.stringify(args).length; const e = (envios[canal] ??= { vezes: 0, bytes: 0, maior: 0 }); e.vezes++; e.bytes += n; e.maior = Math.max(e.maior, n); } catch { /* não serializa */ }
    return enviarOriginal(canal, ...args);
  };
  await esperar(6000);
  const resultado = { fases: [], linhaDoTempo: [], envios };
  resultado.fases.push(await fase('janela à vista', 40_000));
  janela.hide();
  resultado.fases.push(await fase('janela escondida', 40_000));
  janela.show();
  await esperar(3000);
  // Vazamento: eventos de batalha a cada 1,2 s (demonstração) por vários minutos, abrindo e fechando diálogos.
  const inicio = Date.now();
  while (Date.now() - inicio < minutos * 60_000) {
    // Abre e fecha as janelas mais pesadas (conta, caça, mercado, finanças, preços, galeria) e a visão geral.
    await naTela(`
      const fechar = () => document.querySelectorAll('dialog[open]').forEach((d) => d.close());
      const ir = async (sel, ms) => { const b = document.querySelector(sel); if (b) { b.click(); await new Promise(r => setTimeout(r, ms)); } fechar(); await new Promise(r => setTimeout(r, 300)); };
      await ir('#abrir-conta', 1500);
      await ir('#abrir-caca', 2500);
      await ir('[data-acao="mercado"]', 1500);
      await ir('[data-acao="mercado-pokemon"]', 1500);
      await ir('[data-acao="financas:extrato"]', 1200);
      await ir('[data-acao="precos:meus"]', 1200);
      await ir('[data-acao="precos:tendencias"]', 1000);
      await ir('[data-acao="galeria"]', 1000);
      document.getElementById('visao-botao')?.click(); await new Promise(r => setTimeout(r, 1500)); document.getElementById('visao-botao')?.click();
      return true;`).catch(() => {});
    await esperar(20_000);
    try { await naTela('if (window.gc) window.gc(); return true;'); } catch { /* sem gc */ }
    resultado.linhaDoTempo.push({ min: (Date.now() - inicio) / 60_000, ...metrica(), tela: await tela() });
  }
  clearInterval(relogio);
  resultado.atrasoMaxNucleoMs = atrasoMax;
  writeFileSync(arquivo, JSON.stringify(resultado, null, 1));
}
