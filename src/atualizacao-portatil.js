// Atualizar a versão portátil com um clique: o hub baixa o .exe portátil da versão nova da página de versões
// do GitHub, para a mesma pasta do portátil de agora, confere o resumo SHA-256 que o GitHub publica junto com o
// arquivo e, só se bater, deixa abrir a versão nova. O arquivo velho fica onde está (você apaga quando quiser).
// Sem Electron, para dar para testar.

export const nomeDoPortatil = (versao) => `PokeHubIdle-${String(versao).replace(/^v/, '')}-portatil.exe`;
// Até a 1.1.1 o projeto se chamava PokeIdle Hub: o arquivo e o repositório podem vir com qualquer um dos nomes.
const nomeAntigoDoPortatil = (versao) => `PokeIdle-Hub-${String(versao).replace(/^v/, '')}-portatil.exe`;
const REPOS_IRMAOS = [['andersonlucasmb/pokeidle-hub', 'andersonlucasmb/pokehubidle']];
const reposAceitos = (repo) => {
  const r = String(repo ?? '').toLowerCase();
  return [r, ...REPOS_IRMAOS.filter((par) => par.includes(r)).flat()];
};

export const digestValido = (d) => typeof d === 'string' && /^sha256:[0-9a-f]{64}$/i.test(d);

/**
 * O arquivo portátil da versão publicada, se ele existir e vier com o resumo SHA-256 do GitHub.
 * `release`: resposta de /releases/latest. Só aceita endereço de download do próprio repositório.
 */
export function assetDoPortatil(release, repo) {
  const versao = String(release?.tag_name ?? '').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(versao)) return { ok: false, motivo: 'versão publicada sem número' };
  const nomes = [nomeDoPortatil(versao), nomeAntigoDoPortatil(versao)];
  const a = (Array.isArray(release?.assets) ? release.assets : []).find((x) => nomes.includes(x?.name));
  if (!a) return { ok: false, motivo: `a versão ${versao} não tem o arquivo ${nomes[0]}` };
  const nome = a.name;
  const url = String(a.browser_download_url ?? '');
  if (!reposAceitos(repo).some((r) => url.toLowerCase().startsWith(`https://github.com/${r}/releases/download/`))) return { ok: false, motivo: 'endereço de download fora do repositório' };
  if (!digestValido(a.digest)) return { ok: false, motivo: 'o GitHub não mandou o resumo SHA-256 do arquivo' };
  return { ok: true, versao, nome, url, tamanho: Number(a.size) || null, sha256: a.digest.slice(7).toLowerCase() };
}
