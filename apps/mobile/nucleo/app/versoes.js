// Versões do PokeHubIdle: o que mudou em cada uma (Novidades) e a conferência de versão nova na página de
// versões do GitHub. O app só lê a última versão publicada e abre a página no navegador: baixar e instalar
// o APK é sempre você.

import { compararVersoes, novidadesAoAbrir } from '../novidades.js';

export { compararVersoes };

// O PC e o celular saem do mesmo repositório (2.2.2): as versões do celular têm a tag mobile-vX.Y.Z.
export const ULTIMA_VERSAO = 'https://api.github.com/repos/andersonlucasmb/pokehubidle/releases?per_page=30';
export const PAGINA_VERSOES = 'https://github.com/andersonlucasmb/pokehubidle/releases';

// A mais nova primeiro. Toda versão do package.json precisa estar aqui (um teste confere).
export const NOVIDADES_APP = [
  {
    versao: '2.5.0', data: '2026-12-25',
    itens: [
      'Temas novos: Selva, verde de mata, e Savana, amarelo de sol. Ficam em Ajustes > Aparência.',
      'Páginas: uma lista longa começa logo depois do título, sem deixar meia tela em branco.',
    ],
  },
  {
    versao: '2.4.0', data: '2026-12-25',
    itens: [
      'Cartão da conta: o pokémon principal maior e o time de ponta a ponta, com o nível de cada um.',
      'Quem é Shiny leva o brilho no canto da caixinha do time.',
      'Páginas: o que é do mesmo assunto fica junto, sem separar um campo dos botões dele.',
      'Celulares estreitos: XP, Gold e Abatidos na mesma linha.',
    ],
  },
  {
    versao: '2.3.0', data: '2026-12-22',
    itens: [
      'Visual retrô refeito em todas as telas: xadrez e madeira de volta ao lugar, cada assunto no seu quadro, menos texto e letra pixelada mais fácil de ler. O seu tema continua o mesmo que você escolheu.',
      'Ajustes em três grupos: Jogo, App e Ajuda.',
      'Lives: antes de ligar, o app avisa do risco para a sua conta da Twitch e da Kick. O baú de bônus também pede confirmação.',
      'Páginas refeitas: título não fica mais sozinho no fim, e a página não pula quando um número atualiza.',
      'Reabastecer: número que não dá para ler mantém o que estava salvo e avisa, em vez de virar 0.',
    ],
  },
  {
    versao: '2.2.2', data: '2026-12-22',
    itens: [
      'Baú da Twitch: agora vem desligado, como no PC. Quem quiser liga em Lives.',
      'Reabastecer: o limite de ouro do dia não estoura mais quando a conexão cai no meio de uma compra, e uma falha numa conta não desliga as outras. Entrar de novo na conta não religa o que você desligou.',
      'Conexão: espera crescente quando o servidor do jogo cai, e a volta à hunt depois do nocaute não se perde.',
      'Tirar uma conta do app apaga também o login da Twitch e da Kick dela. O relatório de erro sai sem os nicks de contas tiradas.',
      'As fórmulas do jogo rodam isoladas, sem acesso ao celular nem às suas contas.',
      'Tema novo Rotom Neon. Telas ajustadas para leitor de tela e com contraste melhor.',
      'O projeto agora fica num repositório só: github.com/andersonlucasmb/pokehubidle.',
    ],
  },
  {
    versao: '2.2.1', data: '2026-12-20',
    itens: [
      'Janelas sem rolagem: o que não cabe vira páginas (‹ Anterior · 1 / 3 · Próxima ›).',
    ],
  },
  {
    versao: '2.2.0', data: '2026-12-20',
    itens: [
      'Esquenta menos: o cartão atualiza ao abrir a aba, ao tocar e a cada 1 min, sem a telinha de lutas. Ver o jogo abre no modo ULTRA do próprio jogo (Ajustes > Economia).',
      'Lives: o chat abre só para ler os pontos, a cada 5 min, e fecha. O player continua. O baú da Twitch pode atrasar até 5 min (dá para desligar em Lives).',
      'Cartão: o visor retrô com drops raros, mochila, bônus de XP, XP, Gold e Abatidos por hora, tempo e lucro. Trocar hunt fica no cartão; Onde caçar e Remover, em Mais.',
      'Medição: a temperatura da bateria e as mensagens do jogo por minuto. Acima de 45 °C, o app avisa.',
    ],
  },
  {
    versao: '2.1.0', data: '2026-12-18',
    itens: [
      'Verificação de humano: quando o jogo pede, o app para de mandar comandos pela conta e avisa, com o botão Ver o jogo para você confirmar. O app nunca responde por você.',
      'Limite de 4 contas: os avisos explicam quando o celular e o PC juntos passam do limite da rede, ou quando a mesma conta está aberta nos dois. Antes de cada conta nova, o app pergunta do Grupo de Vínculo; na primeira abertura, mostra as regras do jogo.',
      'Depot e Coleção: "Depot N / 5.000" no cartão, com aviso em 95%. Drops raros: a lista vem do jogo e você escolhe quais avisam (Ajustes > Drops raros).',
      'Treinadores online no topo (toque para ver pessoas diferentes, países e o recorde). Ajustes com um resumo em cada seção, Aplicar em todas as contas nas automações e Todas na conexão leve com um botão.',
      'Cartão da conta: o pokémon em campo (quem desmaiou fica com um X), nível, sessão, custos e Depot, e você escolhe o que aparece.',
      'Lives: em outras contas (4 no total no celular, cada conta com o próprio login da Twitch e da Kick; um canal não vai para duas contas), prioridade por canal com o sub primeiro, "Lives 3/4 contando" na notificação e aviso de live parada há 15 min. Antes de entrar na Kick de outra conta, o aviso: essa Kick fica presa àquela conta para sempre.',
      'Atualizar: Ajustes > Versão e novidades mostra a última publicada e baixa o APK direto. Telas revistas para celular pequeno, deitado e com fonte grande.',
    ],
  },
  {
    versao: '2.0.0',
    itens: [
      'O app agora é só para o celular: Contas (o farm), Onde caçar, Lives e Ajustes, com o Reabastecer de poções e bolas. O app fica menor e mais leve.',
      'Mercado, vitrine, Bolsa, venda ao NPC, galeria, Passe, chocadeira, Torre e Guerra, objetivos, finanças e os avisos no Discord e no Telegram saíram daqui: continuam no PokeHubIdle do PC, que mantém tudo.',
      'A versão de PC deste app (Electron) saiu. No PC, use o PokeHubIdle.',
    ],
  },
  {
    versao: '1.5.1',
    itens: [
      'Torre e Guerra: quando fecha o ranking da semana da Torre, o prêmio da sua posição de agora e o próximo título, e o tamanho do time da guild na guerra (o time de 15). Tudo lido do próprio jogo, só para consulta.',
    ],
  },
  {
    versao: '1.5.0',
    itens: [
      'Celular (APK) enxuto: só as contas caçando, as lives, o reabastecer de poções e bolas e o Onde caçar. Mercado, finanças, galeria e o resto continuam na versão de PC, que mantém tudo.',
      'Lives no celular mais leves (chat sem imagens e sem a lista de mensagens, player sem desenhar o vídeo) e contando com o app minimizado: o próprio Android lê o saldo a cada minuto e o app conta tudo quando volta. Para isso, permita \"Sobrepor a outros apps\" em Lives.',
      'Onde caçar: a ordem Outland (drops raros por hora, com o nível da sua Outland), o risco de cada hunt e o ícone dos pokémon nas listas.',
      'Lives: \"sou sub ★\" (esses canais vêm primeiro no Automático) e os bônus do PokeIdle que o saldo já paga, com o maior pacote de horas.',
      'No PC: aviso de pokémon da vitrine (por ganho ou nota final) que abre a compra, busca por nome ou vendedor, Bolsa (NPC ou Mercado?), quanto um boost de XP encurta a subida e a venda ao NPC do Depot (opcional, desligada).',
      'No PC: Monitor de CPU e memória por parte, relatório flutuante sempre por cima e atalhos de teclado (F1 mostra a lista).',
      'Relógios da Guerra de Guilds e da Torre (posição no ranking e \"lá dentro nada cura\"). Quando o jogo manda campos novos, o registro anota só os nomes, para a próxima versão.',
    ],
  },
  {
    versao: '1.4.0',
    itens: [
      'Telinha com o desenho do pokémon, como no hub: o que está enfrentando e cada linha das últimas lutas (ícones do próprio jogo).',
      'Pontos das lives: pontos por dia (7, 30 e 90 dias) e por hora, meta de pontos por canal, o último resgate e, no PC, a memória das lives na barra de baixo.',
      'Cartão da conta: quando chegam o próximo nível e a próxima hunt, as capturas da sessão e o número de avisos novos (toque para ver só os daquela conta).',
      'Detalhes da conta: Planejar nível (com a equipe pelo XP Share) e as Habilidades do Inicial (abates até o Ao2 e o TM).',
      'Onde caçar: Meus pokémons para farm, a melhor hunt de cada pokémon da conta em XP/h e ouro/h, com filtro por elemento.',
      'Mercado: a linha das últimas 4 semanas nas Tendências e os pokémon travados na Coleção marcados no Precificar.',
      'Jogo: os próximos baús do Passe e até quando o Passe Premium cobre. Avisos de shiny no Discord e no Telegram com o desenho do pokémon.',
      'Apoie o PokeHubIdle (Ajustes, ou o botão no topo do PC): Pix com QR Code e o link de indicação.',
    ],
  },
  {
    versao: '1.3.0',
    itens: [
      'Pokémon à venda: a vitrine do Mercado com a nota na evolução final e o ganho na revenda, com filtros e compra só no seu toque.',
      'Precificar meus pokémon: preço sugerido em ouro e gemas, a faixa, quanto você recebe e quando evoluir compensa.',
      'Tendências de preço: vendas por dia, preço típico e se está subindo ou caindo.',
    ],
  },
  {
    versao: '1.2.0',
    itens: [
      'Objetivos do dia e da semana, marcados por conta, na aba Jogo (zeram sozinhos e avisam 1 h antes).',
      'Histórico de 7, 30 e 90 dias e as quedas, Meta de ouro e diamantes do Discord nos Detalhes da conta.',
      'Finanças: lucro realizado das revendas, 90 dias e Comparar contas.',
      'Avisos também no Discord (webhook) e no Telegram (bot), com os segredos cifrados no aparelho.',
    ],
  },
  {
    versao: '1.1.0',
    itens: [
      'Telinha da conta, como no hub: o que está enfrentando agora, as últimas lutas e o brilho do shiny.',
      'Cartão da conta no formato da coluna do hub: nível do treinador e do pokémon, moedas, estoque e números por hora.',
      'Versão de PC no layout do hub: contas no topo, menu de ícones, Lives ao lado da conta e barra de baixo.',
      'Tema Automático (o padrão): claro ou escuro, como o celular ou o PC.',
    ],
  },
  {
    versao: '1.0.0', data: '2026-12-14',
    itens: [
      'Parar tudo no topo: nenhum comando sai para o jogo até você tocar em Retomar.',
      'Atividade, na aba Contas: os últimos 60 avisos, inclusive os que não viraram notificação.',
      'Detalhes da conta: caça ao vivo, bônus de XP, quando sobe de nível, chance de captura e de shiny.',
      'Planejar a ausência: quanto de bola, poção e revive a conta gasta em X horas e quanto falta comprar.',
      'Hunt melhor que a de agora: a cada 30 min o app confere e mostra no cartão; a troca é você quem faz.',
      'Automações do jogo (bola, poção e revive automáticos) pelo app, com a mesma regra do VIP do jogo.',
      'Aviso de versão nova, Novidades e Relatar um problema em Ajustes.',
    ],
  },
  { versao: '0.10.0', itens: ['Visual do hub do PC, com os seis temas, e a marca nova do app.'] },
  { versao: '0.9.0', itens: ['Inglês e espanhol, em Ajustes > Idioma.'] },
  { versao: '0.8.0', itens: ['Versão de PC no mesmo código.'] },
  { versao: '0.7.0', itens: ['Lives da Twitch e da Kick no celular.'] },
  { versao: '0.6.0', itens: ['Mercado: preços, ofertas, compra com Confirmar, loja de ouro, Finanças e simulador de anúncio.'] },
  { versao: '0.5.0', itens: ['Galeria, Torre, Guerra de Guilds, voto e relógios na aba Jogo.'] },
];

export const novidadesDoApp = (vista, atual) => novidadesAoAbrir(vista, atual, NOVIDADES_APP);

/**
 * Lê a lista de versões do GitHub e devolve a mais nova do celular (tag mobile-vX.Y.Z; rascunho e versão de teste
 * não contam). Só aceita a página do próprio projeto como destino. → { versao, url, apk, … } ou null.
 */
export function lerUltimaVersao(lista) {
  const daTag = (r) => /^mobile-v(\d+\.\d+\.\d+)$/.exec(String(r?.tag_name ?? '').trim())?.[1] ?? null;
  const json = (Array.isArray(lista) ? lista : []).filter((r) => r && !r.draft && !r.prerelease && daTag(r))
    .sort((a, b) => compararVersoes(daTag(b), daTag(a)))[0];
  if (!json) return null;
  const versao = daTag(json);
  const html = String(json?.html_url ?? '');
  const url = html === PAGINA_VERSOES || html.startsWith(`${PAGINA_VERSOES}/`) ? html : PAGINA_VERSOES;
  // 2.1: o APK assinado da versão, para baixar direto (só um endereço de download desta mesma página de versões).
  const ativo = (Array.isArray(json?.assets) ? json.assets : []).find((a) => /^PokeHubIdle-\d+\.\d+\.\d+\.apk$/.test(String(a?.name ?? '')) && String(a?.browser_download_url ?? '').startsWith(`${PAGINA_VERSOES}/download/`));
  const publicadaEm = Date.parse(json?.published_at ?? '') || null;
  return { versao, url, apk: ativo ? String(ativo.browser_download_url) : null, apkMB: ativo?.size ? Math.round(Number(ativo.size) / 1048576) : null, publicadaEm };
}

/** Há versão nova? (só se a publicada for maior que a aberta) */
export const haVersaoNova = (atual, ultima) => !!ultima?.versao && compararVersoes(ultima.versao, atual) > 0;
