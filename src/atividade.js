// Atividade: os últimos 60 avisos do hub, para ver o que aconteceu enquanto você não olhava. Sem Electron.
// Entra todo aviso de um tipo ligado nas Preferências, mesmo os que não viraram notificação (hub na tela).

export const MAX_ATIVIDADE = 60;

/** Lista gravada → lista válida (mais novo primeiro). */
export function normalizarAtividade(bruto) {
  const lista = Array.isArray(bruto?.lista) ? bruto.lista : [];
  return {
    lista: lista.filter((a) => a && Number.isFinite(a.em) && a.titulo).slice(0, MAX_ATIVIDADE).map((a) => ({
      em: a.em, tipo: String(a.tipo ?? '').slice(0, 20), titulo: String(a.titulo).slice(0, 200), texto: String(a.texto ?? '').slice(0, 400), alvo: typeof a.alvo === 'string' ? a.alvo.slice(0, 40) : null,
    })),
    vistoEm: Number.isFinite(bruto?.vistoEm) ? bruto.vistoEm : 0,
  };
}

/** Acrescenta um aviso (mais novo primeiro). Avisos iguais em menos de 1 min contam como um só. */
export function anotarAtividade(at, aviso, em = Date.now()) {
  const novo = { em, tipo: String(aviso.tipo ?? ''), titulo: String(aviso.titulo ?? '').slice(0, 200), texto: String(aviso.texto ?? '').slice(0, 400), alvo: aviso.alvo ?? null };
  if (!novo.titulo) return at;
  const ultimo = at.lista[0];
  if (ultimo && ultimo.titulo === novo.titulo && ultimo.texto === novo.texto && em - ultimo.em < 60_000) return at;
  return { ...at, lista: [novo, ...at.lista].slice(0, MAX_ATIVIDADE) };
}

/** Quantos chegaram depois da última vez que a lista foi aberta. */
export const naoVistos = (at) => at.lista.filter((a) => a.em > at.vistoEm).length;
