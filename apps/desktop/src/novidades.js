// Novidades de cada versão, para a janela "Novidades desta versão". Aparece sozinha uma vez, na primeira
// abertura depois de atualizar (o hub guarda a última versão vista em dados/versao-vista.json); na primeira
// instalação não aparece. Também abre pela barra lateral (Hub > Novidades).
// A versão mais nova fica no topo. Texto curto, do ponto de vista de quem usa o hub.

export const NOVIDADES = [
  {
    versao: '1.7.0', data: '2026-12-25',
    itens: [
      'Jogos lado a lado: na Visão geral, abra o jogo de todas as contas ao mesmo tempo, em quadros, e amplie um quando quiser. Usa mais memória, e a conexão leve volta quando você sai.',
      'Zoom do jogo: escolha em Preferências > Desempenho com que tamanho ele abre, ou aperte Usar sempre ao lado do zoom.',
      'Com o jogo aberto, menus e janelas não escondem mais a tela: ele continua à vista atrás.',
      'Corrigido: com o jogo aberto, trocar de conta ou usar os botões do topo deixava o jogo por cima de tudo.',
      'As quatro lives e as quatro contas aparecem sempre juntas: a tela escolhe o formato que cabe na sua janela.',
      'A janela agora encolhe para dividir a tela com outro programa. Estreita, ela mostra a conta ou as lives, e o botão Lives troca.',
      'Temas novos: Selva, verde de mata, e Savana, amarelo de sol. O símbolo do app aparece ao lado do nome, nas cores do tema.',
    ],
  },
  {
    versao: '1.6.0', data: '2026-12-25',
    itens: [
      'Simulador de pokémon: o poder dele na caça (PvE), no ginásio e ranqueado e na Guerra de Guildas, em qualquer nível, com os status, os golpes e um duelo contra outro pokémon seu. Fica em Sua conta > Simulador de pokémon.',
      'No simulador, mexa em nível, IV, qualidade, potência, shiny, refino, Z-Move e evolução e veja quanto muda. "O que rende mais" mostra quanto cada melhoria aumenta o poder. As contas são as do próprio jogo.',
      'Visão geral: o pokémon principal cresce com o cartão e o time vai de ponta a ponta, com o nível de cada um. Quem é Shiny leva o brilho no canto da caixinha.',
      'Páginas: o que é do mesmo assunto fica junto. Uma live não se separa mais dos botões dela, e em telas comuns as quatro cabem na mesma página.',
      'Telas pequenas e grandes: os tamanhos se ajustam melhor, de janelas baixas a monitores 2K.',
    ],
  },
  {
    versao: '1.5.0', data: '2026-12-22',
    itens: [
      'Visual retrô refeito em todas as telas: xadrez e madeira de volta ao lugar, cada assunto no seu quadro, menos texto e letra pixelada mais fácil de ler. O seu tema continua o mesmo que você escolheu.',
      'Páginas refeitas: título não fica mais sozinho no fim, a janela não muda de tamanho ao trocar de aba e a página não pula quando um número atualiza.',
      'Tabelas: clique no título da coluna para ordenar. O filtro só aparece quando a lista é grande.',
      'Preferências: uma seção por vez. A explicação de cada tela ficou no botão i, e os avisos de risco continuam à vista.',
      'Corrigido: em Reabastecer, Mercado, Loja e Simulador, 1.000.000 com pontos era lido como 1. Se o número não dá para ler, o hub mantém o que estava salvo e avisa.',
      'Corrigido: tirar uma regra do Reabastecer apagava outra no lugar, e na Loja dava para mudar a quantidade entre Comprar e Confirmar.',
    ],
  },
  {
    versao: '1.4.0', data: '2026-12-22',
    itens: [
      'Compra automática no Mercado: crie regras com o item ou o pokémon (shiny, P5 ou por nota), o preço máximo, a quantidade e a conta, e o hub compra quando aparecer. Fica em Mercado > Compra automática.',
      'Ela vem desligada e só gasta ouro, com limite por dia em cada conta e uma reserva que nunca é gasta. Gemas e diamantes, nunca.',
      'O hub espera a retenção de 2 min do anúncio e entra no mesmo sorteio dos outros jogadores, então pode perder. Compra no Mercado não se desfaz: comece com valores baixos.',
    ],
  },
  {
    versao: '1.3.2', data: '2026-12-22',
    itens: [
      'Votos: a página abre numa janela do hub ligada à conta com voto liberado, com o login dela. "No navegador" continua como opção.',
      'Reabastecer: o limite de ouro do dia não estoura mais quando a conexão cai no meio de uma compra, e uma falha numa conta não desliga as outras.',
      'Venda ao NPC: não vende nada enquanto os dados do jogo não carregam (não dá para saber quem é lendário) e não trava mais as outras automações.',
      'Planejar nível: o boost de XP multiplica com os outros bônus, como no jogo, e o Boost dos Atrasados termina no nível certo. Finanças: o custo de uma compra se reparte entre as vendas.',
      'As fórmulas do jogo rodam isoladas, sem acesso ao seu computador nem às suas contas. Tirar uma conta apaga também os logins da Twitch e da Kick dela.',
      'Tema novo Rotom Neon. Telas ajustadas para leitor de tela, com contraste melhor e mais frases em inglês e espanhol.',
      'O projeto agora fica num repositório só: github.com/andersonlucasmb/pokehubidle.',
    ],
  },
  {
    versao: '1.3.1', data: '2026-12-20',
    itens: [
      'Sem rolagem: o que não cabe na janela vira páginas (‹ Anterior · 1 / 3 · Próxima ›, ou a roda do mouse). A barra lateral abre um grupo por vez e as abas das contas encolhem em vez de rolar de lado.',
    ],
  },
  {
    versao: '1.3.0', data: '2026-12-20',
    itens: [
      'Cartão da Visão geral: o visor retrô com drops raros, mochila, bônus de XP, XP, Gold e Abatidos por hora, tempo e lucro. Botão Lives no topo esconde o painel das lives (elas continuam rodando) e as contas ocupam a tela toda.',
      'Economia: Ver o jogo abre no modo ULTRA do próprio jogo (dá para trocar para Economia ou Normal) e a conexão leve avisa o jogo que está em economia. O Monitor mostra as mensagens por minuto de cada conta.',
      'Menos texto: notas mais curtas e a explicação no ⓘ de cada seção.',
    ],
  },
  {
    versao: '1.2.0', data: '2026-12-18',
    itens: [
      'Verificação de humano: quando o jogo pede, o hub para de mandar comandos pela conta, marca a aba com ? e avisa. Você confirma no jogo (Ver o jogo); o hub nunca responde por você.',
      'Limite de 4 contas: os avisos explicam quando o PC e o celular juntos passam do limite da rede, ou quando a mesma conta está aberta nos dois. Antes de cada conta nova, o hub pergunta do Grupo de Vínculo; na primeira abertura, mostra as regras do jogo.',
      'Depot e Coleção: "Depot N / 5.000" no cartão, aviso em 95% e nada de comprar pokémon no Mercado com a Coleção cheia. Discord: no primeiro resgate, o hub pergunta em qual conta prender aquele Discord e depois só resgata nela.',
      'Drops raros: a lista vem do jogo (hunt, boss e Torre) e você escolhe quais avisam. Treinadores online na barra de baixo, com pessoas diferentes e o recorde.',
      'Preferências novas: menu com um resumo de cada seção e busca. Aplicar em todas as contas nas Automações do jogo e Todas na conexão leve com um botão.',
      'Cartão da conta: o pokémon em campo (quem desmaiou fica com um X), nível, sessão, custos e Depot, e você escolhe o que aparece.',
      'Lives: prioridade dos canais por conta (sub primeiro), lives em outras contas (cada uma com o próprio login, até 16 no PC, nunca o mesmo canal em duas contas a não ser que você libere) e recarga da live com o vídeo parado 90 s, com espera crescente.',
      'Relatório flutuante: as contas separadas por área de farm (Outland/Torre, Boss e Hunt), e dá para esconder as colunas de drop que você não usa.',
    ],
  },
  {
    versao: '1.1.4',
    itens: [
      'Torre Eterna: quando fecha o ranking da semana e o prêmio da sua posição de agora, e o próximo título (andar e nome), lidos do próprio jogo.',
      'Guerra de Guilds: o tamanho do time da guild (o time de 15), no relógio e no aviso de quem ficou abaixo do corte. Quem escala o time continua sendo você, no jogo.',
    ],
  },
  {
    versao: '1.1.3',
    itens: [
      'Nomes novos do jogo: o Mercado da Comunidade aparece como Mercado (RMT), como no menu do jogo agora.',
      'Planejar nível: quanto um boost de XP encurtaria a subida do treinador e do pokémon (a Loja não tem mais limite diário de boosts). Só conta: o hub não compra.',
      'Relógios: a próxima Guerra de Guilds (inscrita, posição, corte e a última) e, na Torre Eterna, a posição no ranking da semana e o lembrete de que lá dentro nada cura.',
      'Mercado: o filtro da vitrine de pokémon procura também pelo nome do vendedor.',
      'Updates do jogo: quando a Torre, a Guerra ou a vitrine trazem campos que o hub ainda não usa, o registro mostra só os nomes deles, para a próxima versão aproveitar.',
    ],
  },
  {
    versao: '1.1.2', data: '2026-12-12',
    itens: [
      'Novo nome: PokeHubIdle (antes PokeIdle Hub), para não confundir o projeto com a marca do jogo. Dados, logins e configurações continuam onde estavam.',
      'Onde caçar? passa a contar o Prey de Spawn: a espécie da cartela pesa mais no XP e no ouro por abate, e a parada entre ondas se divide por mais selvagens.',
      'Lembrete de VPN: se a internet estiver saindo por uma VPN ou um proxy (o jogo bloqueia), o hub avisa e mostra um alerta no rodapé. Ele só avisa: nunca mexe na VPN.',
      'Cartão da conta: o bônus de XP somado com cada parte, quando chegam o próximo nível do treinador e do pokémon e a próxima hunt, e a hunt melhor que a de agora (a troca é sua, em Onde caçar).',
      'Conta online sem abates há 10 min vira aviso: pokémon desmaiado sem revive, falta de poção ou hunt travada.',
      'Lives: meta de pontos por canal em Pontos por dia, o último resgate ao lado do título e a memória da Twitch e da Kick no rodapé.',
      'Poções e bolas: Planejar a ausência mostra quanto de cada item a conta gasta em X horas e quanto falta comprar.',
      'Apoie: a chave Pix agora é o e-mail andersonlucasmb@gmail.com.',
    ],
  },
  {
    versao: '1.1.1', data: '2026-12-10',
    itens: [
      'Lives sem imagem (em teste, ligado): o player de cada live continua tocando escondido, porque é ele que conta como assistindo, mas o vídeo não é mais desenhado na janela. O botão Ver vídeo, em cada telinha, mostra a imagem só daquela live. Para voltar ao jeito antigo: Lives > Opções > Lives sem imagem.',
      'Kick em 160p: o seletor de qualidade da Kick passou a valer. O hub escolhe a qualidade no player da Kick (160p por padrão); em Auto, a própria Kick decide.',
    ],
  },
  {
    versao: '1.1.0', data: '2026-12-10',
    itens: [
      'Bateria de testes de desempenho, bugs e visual: 10 min com as janelas abrindo e fechando sem parar, sem vazamento de memória (núcleo estável em ~155 MB, tela em ~145 MB) e com processador abaixo de 3%; tela conferida em 7 tamanhos, 2 temas e 3 idiomas.',
      'Correções: o "Como funciona" das lives aparecia vazio em telas baixas; o Precificar não contava o refino na nota do pokémon (a nota e o preço sugerido ficavam abaixo do que o jogo mostra); um aviso podia tentar mexer no ícone da bandeja depois de o hub fechar.',
      'Precificar meus pokémon: os pokémon travados na Coleção aparecem marcados (destrave no jogo antes de anunciar).',
    ],
  },
  {
    versao: '1.0.10', data: '2026-12-09',
    itens: [
      'Aviso das compras feitas pelo hub: compra feita, feita em parte, perdida no sorteio, recusada ou sem resposta (Preferências > Avisos).',
      'Visão geral: o cartão de cada conta mostra as capturas da sessão (passe o mouse para ver por hora e os shinies).',
    ],
  },
  {
    versao: '1.0.9', data: '2026-12-09',
    itens: [
      'Precificar meus pokémon (Mercado): o preço sugerido para anunciar cada pokémon da conta que pode ir ao Mercado, em ouro e em gemas, com a faixa da venda rápida até o mais alto, quanto você recebe sem a taxa e a raridade da nota.',
      'Z-Move e golpe em área: os pokémon com esses golpes mostram também o valor "com os discos" (o sugerido mais o preço do disco de cada golpe no Mercado), porque as vendas do jogo não dizem se o pokémon tinha esses golpes.',
      'Tendências de preço (Mercado): vendas por dia, preço típico e se o preço da espécie está subindo ou caindo, comparando pokémon de nota parecida, com a linha das últimas 4 semanas.',
      'Simular anúncio (Mercado): digite o preço e veja a taxa do jogo (com as faixas em gemas), a diária do anúncio de pokémon e quanto sobra. Ou digite quanto quer receber e o hub diz por quanto anunciar.',
    ],
  },
  {
    versao: '1.0.8', data: '2026-12-09',
    itens: [
      'Finanças (barra lateral): Extrato com o que entrou e saiu de ouro, gemas e diamantes por conta e por dia (caça, vendas no Mercado e ao NPC, loja de ouro, compras no Mercado, diamantes do voto e do Discord), Lucro realizado das revendas e Comparar contas lado a lado.',
      'Shiny e drops raros (Sua conta): a galeria de cada shiny capturado, shiny de ovo e drop raro, com data, conta e hunt.',
      'Meta de ouro: em Conta > Resumo, "Ouro até" diz quando a conta chega lá no lucro por hora de agora (ouro da caça menos poções, revives e bolas).',
      'Mercado: o aviso de item abaixo do alvo ou de oferta abre a compra já preenchida, e há um aviso novo de pokémon da vitrine por ganho na revenda ou nota final. A compra continua saindo só do seu clique em Confirmar.',
      'Mercado: pedra comprada no Mercado fica presa na conta (o jogo não deixa anunciar de novo). O hub tirou o "ganho na revenda" das pedras e não avisa mais oferta de pedra como revenda.',
      'Versão portátil: o botão de atualização baixa o portátil novo para a mesma pasta, confere o SHA-256 publicado pelo GitHub e abre a versão nova.',
      'Ícones de reserva: quando o ícone de um pokémon não carrega do jogo, o hub usa o sprite do projeto aberto PokeAPI (pelo número da Pokédex). Os ícones do jogo vêm sempre primeiro; desligue em Preferências > Aparência.',
    ],
  },
  {
    versao: '1.0.7', data: '2026-12-09',
    itens: [
      'Comprar no Mercado da Comunidade pelo hub: em Mercado, o botão Comprar abre a compra de um anúncio da vitrine de pokémon ou a compra em quantidade de um item (o jogo junta os anúncios mais baratos e mostra o total antes). Você escolhe a conta e confirma; o hub nunca compra sozinho no Mercado.',
      'Compras em Gemas ficam desligadas até você ligar em Preferências > Compras. Anúncio em retenção espera o contador zerar, e o hub avisa quando o vendedor é uma conta sua (a compra não se desfaz).',
      'Comprar agora na loja de ouro: na aba Poções e bolas da conta, escolha a poção, o revive ou a pokébola e a quantidade, e confirme.',
      'Diamantes do Discord: na aba Discord da conta, cole o código do #reedem-codes (tag IDLE ou convites) e resgate naquela conta. O hub mostra o que o jogo respondeu e como está a tag IDLE. O hub não entra no seu Discord.',
    ],
  },
  {
    versao: '1.0.6', data: '2026-12-09',
    itens: [
      'Visão geral preenche a tela: com 4 contas os cartões ficam em 2 × 2 e ocupam a coluna inteira, com o pokémon e os números maiores.',
      'Topo da conta arrumado: os níveis e as moedas ficam na mesma faixa do nome, à direita, sem sobrar espaço vazio. Em janelas estreitas descem para a linha de baixo ocupando a largura toda.',
    ],
  },
  {
    versao: '1.0.5', data: '2026-12-09',
    itens: [
      'Visão geral das contas: um mini aparelho por conta, lado a lado (botão Visão geral ou Ctrl G). Desligada, a tela volta a ser a de sempre.',
      'Moedas no topo da conta: ouro, diamantes e gemas, com quanto mudou desde que o hub abriu.',
      'Histórico de 7, 30 e 90 dias na janela da conta: XP, ouro, capturas, horas online, o desempenho de cada hunt e as quedas.',
      'Meus pokémons para farm: a melhor hunt de cada pokémon da conta em XP/h e ouro/h, com filtro por elemento.',
      'Avisos também no Telegram, e o ícone do jogo no aviso de shiny e de drop raro (Discord e Telegram).',
      'Atalhos de teclado (F1 mostra a lista) e o "Como funciona" virou um ícone ⓘ que abre um popup.',
      'Janelas com o mesmo visual retrô da tela inicial, e o link de indicação no Apoie.',
    ],
  },
  {
    versao: '1.0.4', data: '2026-12-09',
    itens: [
      'Níveis no topo da conta: o treinador e o pokémon que está caçando, com a barra do nível atual.',
      'Avisos por conta: um número em cima da aba de cada conta mostra os avisos novos dela. Clique no número para ver só os daquela conta.',
      'Habilidades do Inicial: os abates até o Ao2 e o TM na janela da conta, com aviso quando cada um liberar.',
      'Onde caçar conta o Ao2 do inicial: 2 alvos por golpe, fora da Outland.',
      'Planejar nível mostra a equipe pelo XP Share: 5% do XP do pokémon de batalha, ou 10% com o Exp. Share.',
    ],
  },
  {
    versao: '1.0.3', data: '2026-12-08',
    itens: [
      'Passe de Batalha: última chamada às 23:00 para as contas que ainda não resgataram o dia (a trilha volta ao Dia 1 à meia-noite).',
      'Novidades desta versão: esta janela, que aparece uma vez depois de cada atualização.',
      'Relatar um problema: gera um relatório de erro sem senhas, sessões, webhook ou nicks, para anexar no GitHub.',
      'Correção: marcar ou desmarcar uma live como inscrita não dá mais erro na tela.',
    ],
  },
  {
    versao: '1.0.2', data: '2026-12-08',
    itens: [
      'Passe Premium por conta: a janela do Passe mostra quais contas têm, até quando e até que dia da trilha ele cobre.',
      'Aviso 24 h antes de o Passe Premium acabar. O hub nunca compra: renovar é no jogo.',
      'Correção: o Passe Premium não conta mais como VIP (bônus de XP, relógio do VIP e selo "sem VIP").',
    ],
  },
  {
    versao: '1.0.1', data: '2026-12-08',
    itens: [
      'Passe de Batalha: a trilha de cada conta, o prêmio de hoje e os próximos baús.',
      'Resgatar sozinho (desligado até você ligar): pega o prêmio do dia e avisa o que veio.',
    ],
  },
  {
    versao: '1.0.0', data: '2026-12-08',
    itens: [
      'Primeira versão publicada no GitHub, com instalador e atualização automática.',
      'Barra lateral, Atividade, Pontos das lives, Objetivos, Votar, Monitor e relatório flutuante.',
      'Avisos também no Discord (opcional) e as opções de Leveza para deixar o hub mais leve.',
    ],
  },
];

function partes(v) {
  return String(v ?? '').replace(/^v/, '').split('.').map((x) => parseInt(x, 10) || 0);
}

/** -1, 0 ou 1, comparando "1.2.3" com "1.10.0". */
export function compararVersoes(a, b) {
  const x = partes(a);
  const y = partes(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

/**
 * O que mostrar ao abrir. `vista`: a última versão vista (null na primeira instalação). `atual`: a versão aberta.
 * → { mostrar: [{ versao, itens }], gravar: versão a guardar como vista }
 * Primeira instalação: nada a mostrar (só grava). Voltou para uma versão mais velha: nada, e grava a atual.
 */
export function novidadesAoAbrir(vista, atual, lista = NOVIDADES) {
  if (!atual) return { mostrar: [], gravar: null };
  if (!vista || compararVersoes(atual, vista) <= 0) return { mostrar: [], gravar: compararVersoes(atual, vista ?? '0') === 0 ? null : atual };
  return { mostrar: lista.filter((n) => compararVersoes(n.versao, vista) > 0 && compararVersoes(n.versao, atual) <= 0), gravar: atual };
}
