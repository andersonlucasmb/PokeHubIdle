// Atualizar a versão portátil com um clique: o hub baixa o .exe portátil da versão nova da página de versões
// do GitHub, para a mesma pasta do portátil de agora, confere o resumo SHA-256 que o GitHub publica junto com o
// arquivo e, só se bater, deixa abrir a versão nova. O arquivo velho fica onde está (você apaga quando quiser).
// Sem Electron, para dar para testar.

export const nomeDoPortatil = (versao) => `PokeIdle-Hub-${String(versao).replace(/^v/, '')}-portatil.exe`;

export const digestValido = (d) => typeof d === 'string' && /^sha256:[0-9a-f]{64}$/i.test(d);

/**
 * O arquivo portátil da versão publicada, se ele existir e vier com o resumo SHA-256 do GitHub.
 * `release`: resposta de /releases/latest. Só aceita endereço de download do próprio repositório.
 */
export function assetDoPortatil(release, repo) {
  const versao = String(release?.tag_name ?? '').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(versao)) return { ok: false, motivo: 'versão publicada sem número' };
  const nome = nomeDoPortatil(versao);
  const a = (Array.isArray(release?.assets) ? release.assets : []).find((x) => x?.name === nome);
  if (!a) return { ok: false, motivo: `a versão ${versao} não tem o arquivo ${nome}` };
  const url = String(a.browser_download_url ?? '');
  if (!url.startsWith(`https://github.com/${repo}/releases/download/`)) return { ok: false, motivo: 'endereço de download fora do repositório' };
  if (!digestValido(a.digest)) return { ok: false, motivo: 'o GitHub não mandou o resumo SHA-256 do arquivo' };
  return { ok: true, versao, nome, url, tamanho: Number(a.size) || null, sha256: a.digest.slice(7).toLowerCase() };
}
