// Apoio dos testes que usam o Controle com conexão de mentira (não termina em .test.js: não roda sozinho).
import { afterEach } from 'node:test';

const abertos = new Set();
/** Garante o encerramento mesmo se o teste falhar no meio (senão os relógios do Controle prendem a suíte). */
export function vigiar(controle) { abertos.add(controle); return controle; }
afterEach(() => { for (const c of abertos) { try { c.encerrar(); } catch { /* já encerrado */ } } abertos.clear(); });

/** Espera até acontecer (não um tempo fixo, que falha com o processador ocupado). */
export async function ate(condicao, { prazoMs = 5_000, oQue = 'a condição' } = {}) {
  const fim = Date.now() + prazoMs;
  for (;;) {
    const r = condicao();
    if (r) return r;
    if (Date.now() > fim) throw new Error(`não aconteceu em ${prazoMs} ms: ${oQue}`);
    await new Promise((ok) => setTimeout(ok, 1));
  }
}
