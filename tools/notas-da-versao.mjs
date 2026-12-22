#!/usr/bin/env node
// Confere uma versão antes de publicar e escreve o texto da página de versões (as mesmas Novidades que o app mostra).
// Uso: node tools/notas-da-versao.mjs <desktop|mobile> [tag]   (com a tag, ela tem de ser <app>-v<versão do package.json>)
//      node tools/notas-da-versao.mjs --codigo-android          (o versionCode do APK)
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const RAIZ = new URL('../', import.meta.url);
const APPS = {
  desktop: { nome: 'PC', novidades: async () => (await import(new URL('apps/desktop/src/novidades.js', RAIZ))).NOVIDADES },
  mobile: { nome: 'celular', novidades: async () => (await import(new URL('apps/mobile/nucleo/app/versoes.js', RAIZ))).NOVIDADES_APP },
};
const INSTALAR = {
  desktop: (v) => [
    `- Windows: \`PokeHubIdle-${v}-instalador.exe\` (atualiza sozinho) ou \`PokeHubIdle-${v}-portatil.exe\`.`,
    `- Linux: \`PokeHubIdle-${v}.AppImage\` ou o \`.deb\`.`,
    '- Já usa o hub instalado? A partir da 1.3.2, as próximas versões chegam pelo próprio hub. Da 1.3.1 ou anterior, baixe por aqui uma vez e instale por cima. O Windows pode avisar que o programa não tem assinatura de editor.',
  ],
  mobile: (v) => [
    `1. Baixe o arquivo \`PokeHubIdle-${v}.apk\` abaixo, no celular.`,
    '2. Abra o arquivo e confirme a instalação (o Android pode pedir para permitir instalar deste navegador).',
    '3. Por cima da versão anterior, as contas e os ajustes continuam lá. Da 2.2.1 ou anterior, a atualização precisa ser baixada por aqui.',
  ],
};

export const versaoDe = (app) => JSON.parse(readFileSync(new URL(`apps/${app}/package.json`, RAIZ), 'utf8')).version;

/** O versionCode do Android: sempre cresce com a versão e fica acima dos números usados no repositório antigo. */
export function codigoDoAndroid(versao) {
  const partes = String(versao).split('.').map(Number);
  if (partes.length !== 3 || !partes.every((n) => Number.isInteger(n) && n >= 0 && n < 1000)) throw new Error(`versão inválida: ${versao}`);
  return partes.reduce((s, n) => s * 1000 + n, 0);
}

export async function notas(app, tag = null) {
  if (!Object.hasOwn(APPS, app)) throw new Error('aplicação inválida: use desktop ou mobile');
  const versao = versaoDe(app);
  if (tag && tag !== `${app}-v${versao}`) throw new Error(`A tag ${tag} não é a versão de apps/${app}/package.json (${versao}). Suba a versão antes de criar a tag.`);
  const n = (await APPS[app].novidades()).find((x) => x.versao === versao);
  if (!n) throw new Error(`Faltam as Novidades da versão ${versao}.`);
  return [`## PokeHubIdle ${versao} para ${APPS[app].nome}`, '', ...n.itens.map((t) => `- ${t}`), '', '### Como instalar', '', ...INSTALAR[app](versao), '', 'Confira o SHA-256 dos arquivos em `SHA256SUMS.txt`.'].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    const [app, tag] = process.argv.slice(2);
    console.log(app === '--codigo-android' ? codigoDoAndroid(versaoDe('mobile')) : await notas(app, tag));
  } catch (e) { console.error(e.message); process.exit(1); }
}
