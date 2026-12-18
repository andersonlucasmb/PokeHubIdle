# PokeHubIdle

*Antes chamado PokeIdle Hub. O nome mudou na 1.1.2 para não confundir o projeto com a marca do jogo; dados, logins e configurações continuam onde estavam.*

Feito por **Anderson Lucas Moreira** (PernasTortas no PokeIdle) · contato: [andersonlucasmb@gmail.com](mailto:andersonlucasmb@gmail.com)

📘 **Tutorial com prints:** [docs/tutorial.pdf](docs/tutorial.pdf) · ♥ **Apoie o projeto:** [Pix](#apoie-o-projeto)

> **Projeto não oficial, feito por um jogador.** Não tem ligação, patrocínio nem aprovação do Pokeidle.io (FASI Sistemas e Tecnologias), não é o Idle Hub nem o Deck oficiais do jogo, e não tem ligação com a Nintendo, a Game Freak, a Creatures ou a The Pokémon Company. Pokémon e os nomes e imagens das criaturas são marcas e obras desses titulares. Este repositório não traz imagens, código nem dados do jogo: o hub baixa do pokeidle.io, enquanto roda, só o que a própria tela do jogo carrega, e guarda isso na pasta `dados/`, que não vai para o repositório.

App do seu PC que mantém a conta do PokeIdle caçando **sem abrir o jogo no navegador**. Tem também a versão para celular Android: [PokeHubIdle app](https://github.com/andersonlucasmb/pokehubidle-app).

## Antes de usar: o que ele faz e o que não faz

| Faz | Não faz (nunca) |
| --- | --- |
| Mantém as suas contas caçando pela conexão leve, com os mesmos comandos da tela do jogo | Responder a verificação de humano, fazer login ou resolver captcha por você |
| Avisa (Windows, Discord, Telegram) o que pede a sua atenção | Gastar diamantes, comprar incubadora, lâmpada ou Passe Premium |
| Compra no Mercado e resgata códigos **só com o seu clique** | Comprar sozinho no Mercado (sem "sniper"), anunciar, sacrificar pokémon |
| Mostra lives oficiais da Twitch e da Kick com um player de verdade, mudo | Assistir live sem player, resgatar pontos de canal por você |
| Calcula hunts, preços, estoque, ritmo, Depot e Coleção | Entrar no seu Discord, ler o seu privado, aceitar Termos, entrar na Torre |
| Funciona no seu PC, na sua internet | Rodar em VPS, servidor, VPN ou proxy; passar de 4 contas |

**Regras do jogo que valem para você** (Termos do PokeIdle, versão de 14/12/2026):

- **Até 4 contas por pessoa, somando o PC e o celular.** Na mesma rede, no máximo 4 contas conectadas ao mesmo tempo; mais de 4 no mesmo aparelho conta como multiconta. Hub do PC + app do celular na mesma casa somam.
- **Grupo de Vínculo:** as suas contas precisam estar declaradas no Grupo de Vínculo do jogo (com o código do e-mail). O hub pergunta antes de cada conta nova.
- **Sem VPN, VPS ou proxy.** O hub avisa quando percebe uma VPN, mas não troca a sua rede.
- **Verificação de humano:** quando o jogo pede, as ações daquela conta param até você confirmar no jogo. O hub para de mandar comandos por ela e avisa ("abra o jogo e confirme"); quem confirma é sempre você.

Na primeira abertura o hub mostra essas regras e pede que você confirme que leu.

## O que tem

- **Telinha da conta**: um visor que mostra a caça ao vivo (o que está enfrentando, abates, capturas, shiny), o ritmo por hora e os bônus ativos.
- **Ver o jogo**: troca a telinha pela tela oficial do jogo quando você quiser olhar; ao voltar, a conexão leve retoma sozinha.
- **Lives** (desligadas por padrão): até 2 da Twitch e 2 da Kick por conta (1.2: dá para ligar em outras contas, cada uma com o próprio login, até 16 no PC), mudas, na menor qualidade e, por padrão, sem imagem (o player toca escondido; o botão Ver vídeo mostra), com saldo de pontos, pontos por hora e os pacotes de horas dos bônus. Canais onde você é sub vêm primeiro. Pontos por dia (7, 30 e 90 dias, por canal) com meta de pontos por canal, e o último resgate ao lado do título.
- **Torre Eterna e Guerra de Guilds (só leitura)**: relógio da entrada do dia da Torre e aviso quando a guild fica fora do corte das 64.
- **Aviso dos Termos novos**: avisa quando uma conta ainda não aceitou a versão nova dos Termos do jogo (o aceite é sempre você, no jogo).
- **Idiomas**: português, inglês e espanhol (Preferências › Aparência).
- **Guardião**: nada sai para o jogo fora da lista de comandos da tela oficial, e no máximo 10 por minuto por conta.
- **Onde caçar**: as hunts liberadas em ordem de XP/h, ouro/h, shiny/h ou drops raros da Outland (com o nível da Outland da conta), com o risco de cada uma. Conta o Tipo do dia e o Prey (dano, defesa, captura e Spawn). A cada 30 min o hub também confere se há hunt melhor que a de agora (10%+ de XP/h) e mostra no cartão da conta; a troca é sempre você quem faz.
- **Cartão da conta**: o bônus de XP somado com cada parte (VIP, guild, evento…), quando chegam o próximo nível do treinador e do pokémon e a próxima hunt, e o aviso de conta online sem abates há 10 min.
- **Lembrete de VPN**: o hub confere os adaptadores de rede e o proxy do PC (nada sai do seu PC) e avisa se a internet estiver saindo por VPN ou proxy, que o jogo bloqueia. Ele só avisa: nunca liga nem desliga a VPN. VPN ligada no roteador o hub não enxerga.
- **Conta**: XP, capturas com a chance de captura e de shiny, estoque de poções e bolas (quanto tempo dura, e **Planejar a ausência**: quanto falta comprar para X horas), bolsa, tempo online e relógios.
- **Mercado**: radar de itens abaixo da média e pokémon à venda com a nota na evolução final e o ganho na revenda pela média, com filtro de Outland. A compra (um anúncio ou em quantidade) sai só do seu clique em Confirmar.
- **Automações do jogo**: muda pelo hub as mesmas opções do painel de automações do jogo (bola, poção, revive), e mostra se a conta é VIP.
- Automações opcionais do hub: voltar à hunt depois de desmaiar, chocar ovo, vender ao NPC pokémon do Depot (desligado por padrão) e reabastecer na loja de ouro.
- **Finanças**: extrato de ouro, gemas e diamantes por conta e por dia, lucro realizado das revendas e comparação das contas.
- **Shiny e drops raros**: a galeria de cada shiny capturado, shiny de ovo e drop raro.
- **Preços dos pokémon**: preço sugerido para anunciar os seus pokémon (com Z-Move e golpe em área), tendência de preço por espécie e simulador de anúncio.

### Novo na 1.2

- **Verificação de humano:** o hub para de mandar comandos pela conta, marca a aba com **?** e avisa. Você confirma no jogo (botão Ver o jogo).
- **Limite de 4 contas:** os avisos explicam quando o PC e o celular juntos passam do limite da rede, ou quando a mesma conta está aberta nos dois.
- **Depot e Coleção (5.000 cada):** o cartão mostra "Depot N / 5.000", avisa em 95% e o hub não compra pokémon no Mercado com a Coleção cheia.
- **Discord:** no primeiro resgate de diamantes, o hub pergunta em qual conta prender aquele Discord; depois, só resgata nela.
- **Drops raros:** a lista vem do jogo (hunt, boss e Torre) e você escolhe quais avisam (Preferências > Drops raros).
- **Treinadores online:** o número do jogo na barra de baixo; clicando, pessoas diferentes, países e o recorde.
- **Preferências novas:** menu com um resumo de cada seção e busca. **Aplicar em todas as contas** nas Automações do jogo.
- **Todas na conexão leve** com um botão. **Cartão da conta** com o pokémon em campo (quem desmaiou fica com um X), nível, sessão, custos e Depot, e você escolhe o que aparece.
- **Lives:** prioridade dos canais por conta (sub primeiro), lives em outras contas (cada uma com o próprio login da Twitch e da Kick, nunca o mesmo canal em duas contas, a não ser que você libere) e recarga da live parada 90 s, com espera crescente.
- **Relatório flutuante:** as contas separadas por área (Outland/Torre, Boss e Hunt) e as colunas que você quiser.

## Regras do jogo que o hub segue

Os [Termos do Pokeidle.io](https://pokeidle.io/terms), seção 5, permitem automação, desde que ela siga as mesmas regras de quem joga na mão e não explore falhas, não burle limites do jogo (contas por pessoa e por rede, travas e retenções do Mercado) nem sobrecarregue o servidor. Por isso:

| Regra | Como o hub cumpre |
| --- | --- |
| Até 4 contas por pessoa (PC e celular somados) e 4 por rede | O hub recusa uma 5ª conta, para quando o jogo avisa que a rede está cheia e explica quando o PC e o celular juntos passaram do limite |
| Grupo de Vínculo | Antes de cada conta nova, o hub pergunta se as suas contas estão declaradas no Grupo de Vínculo |
| Verificação de humano | Enquanto o jogo espera a sua confirmação, o hub não manda nada por aquela conta. Ele nunca responde o desafio |
| Proibido jogar por VPN, VPS (servidor em datacenter) ou proxy | **Rode o hub só no seu PC, na sua internet de casa ou dados móveis.** Nunca em VPS, servidor na nuvem ou atrás de VPN/proxy: isso dá banimento. O hub não tem nenhuma opção de proxy |
| Só comandos que a tela oficial manda | O Guardião barra qualquer outro e limita a 10 por minuto por conta |
| Mercado | As leituras automáticas (as mesmas consultas da tela oficial) vão no máximo uma a cada 5 s no total, o intervalo do botão Atualizar do próprio jogo, e cada conta no máximo uma a cada 10 s. O hub nunca anuncia e nunca compra sozinho: a compra (um anúncio ou "Comprar em quantidade") sai só do seu clique em Confirmar, com o mesmo pedido da tela do jogo, respeitando a retenção de 2 min e o sorteio da liberação |
| Negociar entre as suas contas só pelo Mercado | O hub não move nada entre contas |
| Pedra comprada no Mercado fica presa na conta | O hub não conta "ganho na revenda" de pedra e não avisa oferta de pedra como revenda |
| Diamantes e Gemas | Diamantes nunca são gastos. Gemas só numa compra no Mercado que você confirma, e só com a opção ligada em Preferências > Compras (desligada por padrão) |
| Código de duas etapas | O hub não mexe no código: se a conta pede o código para comprar no RMT, a compra termina na janela do jogo |
| Discord | O hub não entra no seu Discord, não clica no bot e não lê o seu privado. Você copia o código do #reedem-codes e o hub manda o mesmo /resgatar do chat do jogo. O Discord fica preso à primeira conta em que você resgatar (o hub pergunta antes) |
| Login, captcha e verificação de humano | Sempre você, na janela do jogo. O hub não automatiza login, captcha nem a verificação |
| Depot e Coleção (5.000 cada) | Avisa perto do limite; não compra pokémon no Mercado com a Coleção cheia |
| Termos de Uso novos | O hub só confere se a conta já aceitou e avisa. Quem aceita é você, na tela do jogo |
| Torre Eterna e Guerra de Guilds | Só as consultas das janelas do jogo. O hub nunca entra na Torre (custa Boss Token) nem inscreve ou escala a guild |

A sessão vale como senha. **Ninguém deve pedir que você cole comandos no Console do navegador ou envie a sua sessão**: a equipe do jogo nunca pede a senha, e quem pede está tentando um golpe.

Protocolo conferido no cliente público do jogo.

## Instalar

Código e versões: https://github.com/andersonlucasmb/pokeidle-hub (página **Releases** para baixar o instalador).

Baixe na página de **versões** (Releases) do repositório:

| Arquivo | Para quem |
| --- | --- |
| `PokeHubIdle-<versão>-instalador.exe` | Windows, o jeito mais simples. Instala no seu usuário (sem pedir administrador) e **se atualiza sozinho** |
| `PokeHubIdle-<versão>-portatil.exe` | Windows, sem instalar (pendrive, pasta sua). Avisa quando sai versão nova; com um clique, baixa a nova para a mesma pasta, confere o SHA-256 e abre |
| `PokeHubIdle-<versão>.AppImage` ou `pokeidle-hub_<versão>_amd64.deb` | Linux. Precisa do chaveiro do sistema (GNOME Keyring ou KWallet) para guardar as contas cifradas |

**O Windows pode mostrar "O Windows protegeu o computador"** (SmartScreen): o instalador ainda não tem assinatura digital paga. Clique em **Mais informações › Executar assim mesmo**. O código está todo aqui no repositório para quem quiser conferir.

**Atualização automática** (só a versão instalada): o hub confere as versões a cada 6 horas, baixa a nova em segundo plano, confere o arquivo pelo resumo SHA-512 publicado junto e mostra o botão **Atualizar para…** no topo. Ela também instala sozinha quando você fecha o hub.

**Onde ficam os dados** (contas cifradas, preferências, históricos): na versão instalada, em `%APPDATA%\PokeIdle Hub\dados` (Linux: `~/.config/PokeIdle Hub/dados`); na portátil, numa pasta `PokeIdle Hub - dados` ao lado do .exe (as pastas mantêm o nome antigo do projeto, PokeIdle Hub, para ninguém perder dados na troca de nome); pelo `iniciar.bat`, na pasta `dados` do projeto. Os logins da Twitch e da Kick são os mesmos em todos os jeitos de abrir.

### Pelo código (iniciar.bat)

1. Instale o [Node.js](https://nodejs.org) (versão LTS, 20 ou mais nova), se ainda não tiver.
2. Baixe este repositório (botão **Code > Download ZIP**) e descompacte numa pasta sua.
3. Dê dois cliques em **`iniciar.bat`**. Na primeira vez ele instala o que falta (1 a 3 minutos). Depois, abre direto.

O passo a passo com prints está no [tutorial em PDF](docs/tutorial.pdf).

## Colocar a conta (uma vez)

1. Aperte **Adicionar conta**.
2. Na janela que abrir, entre no PokeIdle normalmente (com o captcha).
3. Pronto: o hub guarda a sessão cifrada pelo Windows, fecha a janela e a conta aparece online.

A sessão vale como senha: fica só neste PC, cifrada no seu usuário do Windows, e nunca aparece na tela nem no registro.

## Lives

As lives vêm **desligadas**. Para usar em mais de uma conta (1.2), abra **Lives nas outras contas** embaixo das telinhas: ligue a conta, veja a memória estimada e entre na Twitch e na Kick dela (login separado). **A Kick fica presa à conta do jogo para sempre** depois de vinculada: use a Kick certa. Para ligar, aperte **Ligar as lives** (ou o botão **Lives** no alto da coluna) e confirme o aviso.

**Antes de ligar, leia:** os termos da [Twitch](https://www.twitch.tv/p/legal/terms-of-service/) e da [Kick](https://kick.com/terms-of-service) proíbem acessar o site por meios automatizados, e a Kick também proíbe inflar métricas. Assistir pelo hub pode ser visto assim, e os pontos ou a conta da plataforma podem ser punidos. O risco é para a conta da Twitch e da Kick, não para a do PokeIdle.

1. Aperte **Entrar na Twitch** e faça login na janela que abrir; feche a janela quando terminar. Faça o mesmo em **Entrar na Kick**.
2. Em **Automático**, o hub abre as lives oficiais que o jogo indicar como ao vivo (no máximo 2 por plataforma, porque elas só pagam pontos em 2 por vez). Na **Kick**, antes de abrir ou trocar cada live, ele espera um tempo sorteado entre 30 s e 2 min. Essa espera não esconde nada da Kick: o risco descrito acima continua o mesmo. Você também pode escolher uma live fixa em cada telinha.
3. **Sou sub:** marque a ★ embaixo da telinha nos canais em que você é inscrito. No Automático, eles vêm primeiro.
4. Embaixo de cada telinha: saldo de pontos, pontos por hora, baús e os bônus do PokeIdle que dá para resgatar (com o maior pacote de horas que o saldo já paga).
5. **⚙ Opções**, no alto da coluna: entrar na Twitch e na Kick, modo leve, **lives sem imagem**, o baú e o **Como funciona** das lives.
   - **Lives sem imagem (1.1.1, ligado por padrão, em teste):** o player de cada live continua tocando escondido, porque é ele que conta como assistindo; só o vídeo deixa de ser desenhado na janela. O botão **Ver vídeo** em cada telinha mostra a imagem só daquela live.
   - **Qualidade da Kick (1.1.1):** o seletor da Kick passou a valer. O hub escolhe a qualidade no player da Kick (160p por padrão); em **Auto**, a própria Kick decide. Ele só escolhe a qualidade: não pausa, não mexe no volume e não clica em nada.

As telinhas e os chats escondidos só navegam dentro da Twitch e da Kick. Um link de fora, nas janelas Assistir e Resgatar, abre no seu navegador.

Esses logins ficam numa sessão do próprio hub, separada do seu navegador. O resgate dos bônus com os pontos é sempre seu, pelo botão **Resgatar**.

**Aviso:** **Pegar o baú sozinho** vem desligado. Ao marcar, o hub mostra um aviso antes de ligar: as [regras dos pontos de canal da Twitch](https://legal.twitch.com/legal/channel-points-acceptable-use-policy) permitem cancelar pontos ganhos de forma proibida, e as diretrizes da Twitch proíbem trapacear nos prêmios. O risco é para a conta da Twitch, não para a do jogo.

## Usar no dia a dia

- Deixe o hub aberto enquanto trabalha. Minimizar não para nada; fechar a janela desliga o hub.
- **Quer jogar no navegador?** Aperte **Pausar** antes. Ao terminar, feche a aba do jogo e aperte **Retomar**. Se esquecer, o hub percebe e pausa sozinho, sem brigar com o navegador.
- **Parar tudo** trava qualquer comando para o jogo na hora.
- **Barra lateral:** tudo o que antes ficava no Menu, sempre à vista. Em janela larga mostra os nomes; o botão do topo recolhe para só os ícones (cada ícone abre a lista do grupo ao lado).
- O registro do Guardião e do hub fica na barra de baixo, junto com o **Monitor** (CPU e memória por parte: tela do jogo, Twitch, Kick e o hub) e o **Relatório flutuante** (janela pequena sempre por cima, ou uma faixa no canto, com as contas, shiny, drops raros, pontos do dia e memória).
- **Atividade:** os últimos 60 avisos, inclusive os que não viraram notificação porque o hub estava na tela.
- **Pontos das lives:** quanto entrou por dia em 7, 30 ou 90 dias, o melhor dia e cada canal.
- **Objetivos:** sua lista do dia e da semana, marcada por conta; zera sozinha (18:00, meia-noite ou segunda) e avisa 1 h antes se faltar marcar.
- **Passe de Batalha:** o dia da trilha de cada conta, o prêmio de hoje (grátis e Premium), os próximos baús e se o dia já foi resgatado. Ligando "Resgatar sozinho" (desligado por padrão), o hub resgata o prêmio do dia com o mesmo botão do jogo, de 1 a 10 min depois da meia-noite de Brasília. Nunca compra o Passe Premium. Com o resgate sozinho desligado, o hub lembra às 20:00 e dá a última chamada às 23:00 para as contas que ainda não resgataram (à meia-noite a trilha volta ao Dia 1). A janela mostra também quais contas têm o **Passe Premium** (até quando e até que dia da trilha ele cobre) e avisa 24 h antes de ele acabar. O Passe Premium é separado do VIP: só o VIP dá o bônus de XP e a bola automática.
- **Votar:** mostra quando o voto do IdleHub libera em cada conta e avisa. O botão abre a página no seu navegador; votar é com você.
- **Discord:** em Preferências, cole o webhook de um canal seu e escolha quais avisos vão para lá (chega no celular). O endereço fica cifrado no PC. Mensagem privada vai sem o conteúdo.
- **Leveza:** limite de quadros por segundo na tela do jogo e recarga das lives de tempos em tempos (uma por vez).
- **Visão geral das contas (Ctrl G):** cada conta num mini aparelho, lado a lado e ocupando a coluna inteira (2 × 2 com quatro contas): o pokémon que está caçando, os níveis, XP/h, ouro/h, abates/h, as capturas da sessão, estoque e ouro. Clicar no cartão abre a conta. Desligada, a tela volta a ser a de sempre.
- **Histórico (janela da conta > Histórico):** 7, 30 ou 90 dias de XP, ouro, capturas e horas online, o desempenho de cada hunt e a linha do tempo das quedas. Fica em `dados/historico.json`.
- **Meus pokémons para farm (Caçar > Meus pokémons para farm):** a melhor hunt liberada de cada pokémon da conta (o ativo, a equipe e os de maior nível, até 20), em XP/h e ouro/h, com filtro por elemento.
- **Telegram:** os avisos marcados na coluna Celular vão também para um bot seu (token cifrado no cofre). No shiny e no drop raro, o aviso do Discord e do Telegram leva o ícone do jogo.
- **Atalhos:** Ctrl 1 a 4 (contas), Ctrl G (visão geral), Ctrl J (jogo), Ctrl H (Onde caçar), Ctrl K (Conta), Ctrl L (Atividade), F1 (lista).
- **Níveis e avisos por conta:** no topo de cada conta, o nível do treinador e do pokémon que está caçando, com a barra do nível. Em cima da aba de cada conta, um número mostra os avisos novos dela; clicar no número abre a Atividade só com os daquela conta.
- **Habilidades do Inicial e XP Share da Equipe (update do jogo de 06/12):** a janela da conta mostra os abates do inicial até o Ao2 e o TM e avisa quando cada um libera. O "Onde caçar" conta o Ao2 (2 alvos por golpe, fora da Outland). O "Planejar nível" mostra quanto XP cada um da equipe leva pelo XP Share (5%, ou 10% com o Exp. Share) e quando sobe.
- **Comprar no Mercado (Mercado > Itens observados ou Pokémon à venda):** o botão Comprar abre a compra de um anúncio da vitrine ou a compra em quantidade de um item (o jogo junta os anúncios mais baratos, cada um pelo preço dele, e mostra o total). Escolha a conta, confira e confirme. Em Gemas, só ligando em Preferências > Compras. O hub avisa quando o vendedor é uma conta sua: negociar entre as suas contas só vale pelo Mercado e não se desfaz.
- **Comprar agora na loja de ouro (janela da conta > Poções e bolas):** poção, revive ou pokébola, até 9.999 por vez, com o seu clique. Não conta no limite do dia do reabastecer.
- **Diamantes do Discord (janela da conta > Discord):** cole o código do canal #reedem-codes (tag IDLE ou convites) e resgate naquela conta. A aba mostra o que o jogo respondeu e como está a tag IDLE. O código vale uma vez só; o hub guarda só o começo dele em `dados/discord-resgates.json`.
- **Finanças (barra lateral):** **Extrato** com o que entrou e saiu de ouro, gemas e diamantes, por conta e por dia, em 7, 30 ou 90 dias: caça, vendas no Mercado e ao NPC, loja de ouro, compras no Mercado e diamantes do voto e do Discord. **Lucro realizado:** cada venda no Mercado ligada à compra do mesmo item (o hub liga sozinho quando só há uma compra possível; nas outras, você escolhe). **Comparar contas:** XP/h, ouro/h, dias ativos e quedas lado a lado. Fica em `dados/livro-caixa.json`.
- **Shiny e drops raros (Sua conta):** a galeria de cada shiny capturado, shiny de ovo e drop raro, com data, conta e hunt, com filtro e busca. Fica em `dados/galeria.json`.
- **Meta de ouro (janela da conta > Resumo > Planejar nível e ouro):** diga quanto ouro quer ter e o hub mostra quando chega, pelo lucro por hora de agora (ouro da caça menos poções, revives e bolas).
- **Avisos do Mercado que abrem a compra:** o aviso de item abaixo do alvo ou de oferta abre a compra já preenchida. O aviso novo de pokémon da vitrine (por ganho na revenda em ouro ou gemas, ou por nota final) faz o mesmo. A compra continua saindo só do seu clique em Confirmar.
- **Precificar meus pokémon (Mercado):** os pokémon da conta que podem ir ao Mercado (nível 50+ e nota 3,5+), com o preço sugerido em ouro e em gemas pelas vendas reais da Tabela de Preços (mesma espécie e shiny, nota e nível parecidos, venda recente), a faixa da venda rápida até o mais alto, quanto você recebe sem a taxa, a raridade da nota e se evoluir rende mais. Pokémon com **Z-Move** ou **golpe em área** mostram também o valor "com os discos": as vendas do jogo não dizem se o pokémon tinha esses golpes, então o hub soma o preço do disco de cada golpe no Mercado (use como teto).
- **Tendências de preço (Mercado):** das espécies que o hub já leu, vendas por dia, preço típico e se o preço está subindo ou caindo (últimos 7 dias contra os dias antes, comparando pokémon de nota parecida), com a linha das últimas 4 semanas. Em ouro ou em gemas.
- **Simular anúncio (Mercado):** pokémon ou item, em ouro ou gemas: a taxa do jogo (com as faixas em gemas), a diária do anúncio de pokémon (paga em ouro, à vista, mesmo no anúncio em gemas) e quanto sobra. Ou diga quanto quer receber e o hub diz por quanto anunciar. O hub só calcula: anunciar é com você, no jogo.
- **Atualizar a versão portátil com um clique:** o botão de atualização baixa o portátil novo para a mesma pasta, confere o SHA-256 publicado pelo GitHub e abre a versão nova.
- **Ícones de reserva (Preferências > Aparência, ligado por padrão):** os ícones do jogo vêm sempre primeiro. Só quando um não carrega, o hub usa o sprite do projeto aberto [PokeAPI/sprites](https://github.com/PokeAPI/sprites), pelo número da Pokédex. Megas e formas especiais ficam com a pokébola. Cada sprite é baixado uma vez, só o que faltou, e fica em `dados/`: o repositório continua sem nenhuma imagem.
- **Novidades:** depois de cada atualização, o hub mostra uma vez o que mudou. Para ver de novo: **Hub > Novidades**.
- **Relatar um problema (Hub > Relatar um problema):** salva um relatório de erro em texto (versão, sistema e as últimas linhas do registro) para anexar no GitHub. Sessões, senhas, cookies, o webhook, e-mails, o seu usuário do PC e os nicks ficam de fora; a janela mostra o texto inteiro antes. O hub não envia nada sozinho.
- Avisos novos: venda no mercado (gemas, ouro ou os dois), resultado das compras feitas pelo hub (feita, em parte, perdida no sorteio, recusada ou sem resposta), mensagem privada, voto liberado e objetivo vencendo.
- As explicações de cada aba (como a conta é feita, de onde vem cada número) ficam fechadas em **ⓘ Como funciona**, embaixo de cada área. Status e avisos continuam à vista.
- **Prey:** as cartelas de hoje entram no **Onde caçar** e nas **Capturas**. Dano e defesa contam só na luta contra a espécie da cartela; a captura multiplica só ela, junto com os boosts, até o teto. O **Spawn** só marca a hunt (Prey +N/onda): o jogo não diz o tamanho das ondas, então o hub não soma os extras na estimativa.

## Proteções ligadas

| Proteção | O que faz |
| --- | --- |
| Limite de contas | Recusa uma 5ª conta (Termos do PokeIdle, seção 5) |
| Lista de comandos | Só os da tela oficial (`hunt.select`, `auto.set`, `shop.buy`, `shop.sellPokemon`, `chocadeira.colocar`, `centro.curar`, `passe.resgatar`, as leituras do Mercado e, só com o seu clique, `market.comprar`, `market.comprarLote` e `convite.resgatar`), no formato da tela e só com os campos que a tela manda, até 10 por minuto |
| Bola automática | Só liga com VIP ativo, como no jogo |
| Bloqueio do jogo (4003) | Para tudo e avisa, sem insistir |
| Rede cheia, sessão vencida, conta aberta em outro lugar | Pausa e mostra o motivo |
| Uma cópia só | Abrir o hub de novo só traz a janela para frente |
| PC acordado | O Windows não suspende enquanto o hub está aberto |

## Modo leve (opcional)

`iniciar-sem-janela.bat` roda só a conexão, sem janela e sem lives, com um painel simples em http://127.0.0.1:8377. Ele usa as contas já guardadas: adicione cada conta antes pelo hub com janela (`iniciar.bat`, botão **Adicionar conta**). Mesmo nesse modo, rode só no seu PC, nunca em VPS ou servidor.

## Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| "sessão vencida: refaça a captura" | Aperte Adicionar conta e entre de novo |
| "pausada: aberta em outro lugar" | Feche o jogo no navegador e aperte Retomar |
| "limite de contas online na rede" | Alguém da casa está com contas online; o limite é 4 por rede |
| "BLOQUEIO do servidor" | Desligue VPN ou proxy; o jogo bloqueia essas conexões |
| Telinha de live preta | Entre na plataforma pelo botão do hub; algumas lives demoram alguns segundos |

## Para quem mexe no código

- Os prints do tutorial saem do modo demonstração (`HUB_DEMO=1 HUB_TESTE_RESP=<pasta>`); o PDF é montado por `docs/gerar-tutorial.py`.
- `npm test`: testes de lógica (conexão contra servidor falso, Guardião, painel, cofre, mercado, estoque e outros).
- `src/`: núcleo (protocolo, sessão, Guardião, cofre DPAPI, métricas). `app/`: o app desktop (Electron), `app/janela/`: a interface.
- **Traduções:** `app/janela/i18n-dicionario.js` (frase em português → inglês e espanhol; números viram `{n}`, pedaços livres `{*}`). Para achar o que falta traduzir: `HUB_I18N_COLETA=1 HUB_IDIOMA=en HUB_DEMO=1 HUB_TESTE_RESP=<pasta>` grava `i18n-faltas.json`.
- **Novidades:** cada versão nova ganha a sua entrada em `src/novidades.js` (um teste confere que a versão do `package.json` está lá).
- **Testes a cada push:** copie `docs/github-actions/testes.yml` para `.github/workflows/testes.yml`. Os modelos de problema (erro e ideia) ficam em `docs/github/ISSUE_TEMPLATE/`: copie a pasta para `.github/ISSUE_TEMPLATE/`.
- **Publicar uma versão:** suba `version` no `package.json`, faça o commit e crie a tag (`git tag v1.0.3 && git push origin v1.0.3`). O GitHub Actions (`.github/workflows/versao.yml`) roda os testes, monta o instalador, a versão portátil, o AppImage e o .deb e publica na página de versões. Na primeira vez, copie `docs/github-actions/versao.yml` para `.github/workflows/versao.yml`.
- Para montar na sua máquina: `npm run pacote:windows` (no Windows) ou `npm run pacote:linux`.
- `dados/` (contas, registro, histórico de pontos, cópias das imagens do jogo) nunca deve ir para repositório; o `.gitignore` já deixa de fora.

## Apoie o projeto

O PokeHubIdle é gratuito. Se ele te ajuda, qualquer doação é bem-vinda e ajuda a manter as atualizações. Doar não libera nada a mais: todas as funções são para todo mundo.

A doação é para o software, nunca por algo do jogo: o autor não troca doação por pokémon, item, ouro, diamante ou serviço no jogo (os Termos do jogo proíbem negociar por fora do Mercado).

- **Pix (e-mail):** `andersonlucasmb@gmail.com`
- **Recebe:** Anderson Lucas Moreira
- No hub, o botão **♥ Apoie** no topo mostra o QR Code e copia o Pix copia e cola.

<img src="app/janela/apoie-pix.png" width="180" alt="QR Code do Pix para apoiar o PokeHubIdle">

## Autor

**Anderson Lucas Moreira** (PernasTortas no PokeIdle) · [andersonlucasmb@gmail.com](mailto:andersonlucasmb@gmail.com)

Dúvidas, sugestões e bugs: abra uma *issue* aqui no GitHub ou mande um e-mail.

## Licença

O código deste repositório está sob a licença MIT (arquivo `LICENSE`), © 2026 Anderson Lucas Moreira. Ela vale só para o código do hub: não dá direito nenhum sobre o jogo, o nome Pokeidle.io ou os materiais de Pokémon. As fontes Atkinson Hyperlegible e Pixelify Sans seguem a licença SIL Open Font License (arquivos em `app/janela/fontes/`).
