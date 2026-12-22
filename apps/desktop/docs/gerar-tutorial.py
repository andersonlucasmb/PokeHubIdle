# Uso: python3 docs/gerar-tutorial.py <pasta dos prints 1366x768> docs/tutorial.pdf app/janela/apoie-pix.png
"""Tutorial em PDF do PokeHubIdle, com prints do modo demonstração (contas e números de mentira)."""
import sys
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle

PRINTS = sys.argv[1]
SAIDA = sys.argv[2]
QR = sys.argv[3]

pdfmetrics.registerFont(TTFont('Sans', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('Sans-B', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))
pdfmetrics.registerFont(TTFont('Sans-I', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Oblique.ttf'))
from reportlab.lib.fonts import addMapping
addMapping('Sans', 0, 0, 'Sans'); addMapping('Sans', 1, 0, 'Sans-B'); addMapping('Sans', 0, 1, 'Sans-I'); addMapping('Sans', 1, 1, 'Sans-B')

L, A = landscape(A4)
MARGEM = 36
TINTA = HexColor('#1b2036')
SUAVE = HexColor('#5a607c')
DESTAQUE = HexColor('#8a3f30')
FUNDO_FAIXA = HexColor('#eef0f8')

corpo = ParagraphStyle('corpo', fontName='Sans', fontSize=10.5, leading=15, textColor=TINTA)
passo = ParagraphStyle('passo', parent=corpo, leftIndent=16, bulletIndent=0, spaceAfter=5)
nota = ParagraphStyle('nota', parent=corpo, fontSize=9, leading=12.5, textColor=SUAVE)

c = canvas.Canvas(SAIDA, pagesize=(L, A))
c.setTitle('PokeHubIdle — tutorial')
c.setAuthor('Anderson Lucas Moreira')
c.setSubject('Como usar o PokeHubIdle')
pagina = [0]


def rodape():
    pagina[0] += 1
    c.setFont('Sans', 8)
    c.setFillColor(SUAVE)
    c.drawString(MARGEM, 18, 'PokeHubIdle · projeto não oficial, sem ligação com o Pokeidle.io nem com a The Pokémon Company · prints do modo demonstração')
    c.drawRightString(L - MARGEM, 18, str(pagina[0]))


def texto(lista, x, y, largura, estilo=passo, numerar=True):
    for i, t in enumerate(lista, 1):
        p = Paragraph(t, estilo, bulletText=f'{i}.' if numerar else None)
        _, h = p.wrap(largura, 1000)
        p.drawOn(c, x, y - h)
        y -= h + estilo.spaceAfter
    return y


def secao(titulo, subtitulo, imagem, passos, obs=None):
    c.setFillColor(FUNDO_FAIXA)
    c.rect(0, A - 64, L, 64, stroke=0, fill=1)
    c.setFillColor(DESTAQUE)
    c.setFont('Sans-B', 20)
    c.drawString(MARGEM, A - 38, titulo)
    c.setFillColor(SUAVE)
    c.setFont('Sans', 10.5)
    c.drawString(MARGEM, A - 55, subtitulo)
    # print à esquerda, passos à direita
    larg_img = 520
    alt_img = larg_img * 768 / 1366
    topo = A - 84
    c.drawImage(f'{PRINTS}/1366x768-{imagem}.png', MARGEM, topo - alt_img, larg_img, alt_img)
    c.setStrokeColor(HexColor('#c3c8dc'))
    c.rect(MARGEM, topo - alt_img, larg_img, alt_img, stroke=1, fill=0)
    x = MARGEM + larg_img + 22
    y = texto(passos, x, topo, L - x - MARGEM)
    if obs:
        texto([obs], x, y - 6, L - x - MARGEM, nota, numerar=False)
    rodape()
    c.showPage()


# ---------- capa ----------
c.setFillColor(HexColor('#0f1326'))
c.rect(0, 0, L, A, stroke=0, fill=1)
c.setFillColor(HexColor('#ffcb5c'))
c.setFont('Sans-B', 40)
c.drawString(MARGEM + 10, A - 150, 'PokeHubIdle')
c.setFillColor(HexColor('#f5f2ea'))
c.setFont('Sans', 18)
c.drawString(MARGEM + 10, A - 185, 'Tutorial: como instalar e usar, passo a passo')
c.drawImage(f'{PRINTS}/1366x768-principal.png', L - MARGEM - 410, 70, 410, 410 * 768 / 1366)
capa = ParagraphStyle('capa', parent=corpo, textColor=HexColor('#bdc3de'), fontSize=11, leading=16)
texto([
    'Mantém as suas contas do PokeIdle caçando sem abrir o jogo no navegador, mostra onde caçar, '
    'acompanha conta, finanças, mercado e lives, e muda as automações do próprio jogo.',
    'Feito por <b>Anderson Lucas Moreira</b> · andersonlucasmb@gmail.com',
    'Projeto não oficial, gratuito e de código aberto (licença MIT). Sem ligação com o Pokeidle.io '
    'nem com a Nintendo, a Game Freak, a Creatures ou a The Pokémon Company.',
    'Os prints são do modo demonstração: contas, números e lives de exemplo.',
], MARGEM + 10, A - 215, 300, ParagraphStyle('capa2', parent=capa, spaceAfter=10), numerar=False)
pagina[0] += 1
c.showPage()

# ---------- antes de começar ----------
c.setFillColor(FUNDO_FAIXA)
c.rect(0, A - 64, L, 64, stroke=0, fill=1)
c.setFillColor(DESTAQUE)
c.setFont('Sans-B', 20)
c.drawString(MARGEM, A - 38, 'Antes de começar')
c.setFillColor(SUAVE)
c.setFont('Sans', 10.5)
c.drawString(MARGEM, A - 55, 'Instalar, abrir e colocar a primeira conta')
col = (L - 2 * MARGEM - 30) / 2
y = texto([
    '<b>Baixe o hub</b> em github.com/andersonlucasmb/pokehubidle, na página de versões (Releases): o <b>instalador</b> (se atualiza sozinho) ou a versão '
    '<b>portátil</b> (sem instalar; atualiza com um clique). No Linux, AppImage ou .deb.',
    'Se o Windows mostrar "O Windows protegeu o computador", clique em <b>Mais informações › Executar assim mesmo</b> '
    '(o instalador ainda não tem assinatura digital paga).',
    'Quem prefere rodar pelo código: instale o Node.js (20 ou mais novo), baixe o projeto e dê dois cliques em <b>iniciar.bat</b>.',
    '<b>Aperte Adicionar conta</b>, entre no PokeIdle na janela que abrir (com o captcha, como sempre) e pronto: '
    'a conta aparece online no topo. Repita para até 4 contas.',
], MARGEM, A - 90, col)
texto([
    '<b>Rode só no seu PC</b>, na internet de casa ou nos dados móveis. Nunca em VPS, servidor na nuvem, VPN ou proxy: '
    'os Termos do jogo proíbem e isso dá banimento.',
    '<b>A sessão vale como senha.</b> Fica só no seu PC, cifrada pelo sistema. Ninguém deve pedir que você cole comandos '
    'no Console do navegador ou envie a sua sessão: é golpe.',
    '<b>Limites do jogo:</b> até 4 contas por pessoa e 4 por rede. O hub recusa a 5ª conta.',
    '<b>O hub nunca</b> gasta diamantes, só compra no Mercado com o seu clique ou por uma regra sua (a compra automática vem desligada; '
    'em Gemas, só com a opção ligada), nunca anuncia e não troca a hunt sem o seu clique '
    '(a não ser para voltar à mesma hunt depois de desmaiar, se você ligar).',
], MARGEM + col + 30, A - 90, col, ParagraphStyle('reg', parent=passo), numerar=False)
rodape()
c.showPage()

secao('1. A tela principal', 'A conta caçando ao vivo, o ritmo por hora e as lives', 'principal', [
    'No topo ficam as contas: clique numa para ver a dela. A estrela marca a conta principal; o número em cima da aba '
    'mostra os avisos novos daquela conta.',
    'O visor mostra o pokémon que está caçando, o selvagem da vez e o que acabou de acontecer, com os níveis do treinador e do pokémon.',
    'Os quadros mostram poções e bolas (quanto tempo duram), o tempo online e XP, ouro e abates por hora.',
    '<b>Ver o jogo</b> troca o visor pela tela oficial; <b>Pausar</b> solta a conta para você jogar no navegador.',
    'À direita, as lives da Twitch e da Kick com os pontos de canal. Elas vêm <b>desligadas</b>: '
    '<b>Ligar as lives</b> mostra antes um aviso sobre os termos da Twitch e da Kick.',
], 'Parar tudo, no topo, trava qualquer comando para o jogo na hora. O botão de desligar fecha o hub inteiro.')

secao('2. A barra lateral', 'Tudo o que o hub faz, em grupos, sempre à vista', 'lateral-grupo', [
    'A barra da esquerda tem os grupos: <b>Caçar</b>, <b>Sua conta</b>, <b>Finanças</b>, <b>Mercado</b> e <b>Hub</b>.',
    'Em janela larga ela mostra os nomes; o botão do topo recolhe para só os ícones (cada ícone abre a lista do grupo ao lado).',
    'Atalhos: Ctrl 1 a 4 (contas), Ctrl G (visão geral), Ctrl J (jogo), Ctrl H (Onde caçar), Ctrl K (Conta), '
    'Ctrl L (Atividade), F1 (lista de atalhos).',
    'Em <b>Hub › Novidades</b> você revê o que mudou em cada versão. O que não cabe na janela vira páginas: use as setas <b>‹ ›</b> embaixo ou a roda do mouse.',
])

secao('3. Visão geral das contas', 'As contas lado a lado (Ctrl G)', 'visao-geral', [
    'Aperte <b>Ctrl G</b> (ou ligue a visão geral nas Preferências).',
    'Cada conta aparece num mini aparelho: o pokémon que está caçando, os níveis, XP/h, ouro/h, estoque e ouro.',
    'Com quatro contas, ficam em 2 × 2 ocupando a coluna inteira.',
    'Clique no cartão para abrir a conta.',
])

secao('4. Onde caçar', 'As hunts liberadas em ordem de XP/h, ouro/h ou shiny/h', 'caca-xp', [
    'Escolha o pokémon no topo (por padrão, o que está caçando agora).',
    'Troque a ordem em <b>XP/h, Ouro/h, Shiny/h</b> ou <b>Outland</b>.',
    'O resumo no alto compara a hunt de agora com a melhor da lista.',
    'A coluna <b>Risco</b> avisa se o pokémon apanha demais ou desmaia naquela hunt.',
    'Aperte <b>Ir</b> para levar a conta para a hunt. A troca é sempre você quem faz.',
], 'Os números são sem bônus (VIP, lives, boosts): eles multiplicam todas as hunts por igual e não mudam a ordem.')

secao('5. Farmar na Outland', 'Drops raros: Boss Token, fragmentos e ossos', 'caca-outland', [
    'No Onde caçar, aperte <b>Outland</b>.',
    'O resumo mostra a sua Outland (o degrau e o multiplicador) e se o seu nível já libera a próxima.',
    'A lista vem na ordem dos abates por hora: na Outland, quem mata mais rápido acha mais drops raros.',
    'Para subir de degrau, troque no seletor da Outland, no Mapa do jogo.',
])

secao('6. Conta', 'Resumo, XP, capturas, estoque e bolsa', 'conta-capturas', [
    'Abra <b>Sua conta</b> na barra lateral ou aperte Ctrl K.',
    '<b>Capturas</b> lista o que a conta pegou, com a nota, a chance de captura e de shiny agora (com os bônus).',
    '<b>Poções e bolas</b> mostra quanto tempo duram, e o botão <b>Comprar</b> na loja de ouro.',
    '<b>Bolsa</b> mostra quanto vale o que você tem, pela média do mercado. <b>Histórico</b> mostra 7, 30 ou 90 dias.',
])

secao('7. Planejar nível e meta de ouro', 'Quando a conta chega no nível e no ouro que você quer', 'conta-plano-ouro', [
    'Na janela da conta, aba <b>Resumo</b>, passe as páginas (›) até <b>Planejar nível e ouro</b>.',
    'Digite o nível que quer alcançar: o hub mostra quanto XP falta e em quanto tempo, no ritmo de agora.',
    'Em <b>Ouro até</b>, digite quanto ouro quer ter.',
    'O hub calcula pelo lucro por hora de agora: o ouro da caça menos o que você gasta em poções, revives e bolas.',
], 'Com menos de 15 minutos medidos, o hub espera ter dados antes de dar a data.')

secao('8. Automações do jogo', 'Bola, poção e revive automáticos, pelo hub', 'automacoes', [
    'Abra <b>Automações</b> em Sua conta.',
    '<b>Arremessar bola</b>: desligada, sem parar ou até capturar. Só funciona com VIP, como no jogo.',
    'Clique nas bolas, poções e revives para marcar quais o jogo pode usar. O número é quanto você tem.',
    'Ajuste em quanto de vida a poção entra (de 10% a 100%).',
], 'São as mesmas opções do painel de automações do jogo. Com a tela do jogo aberta no hub, mude pela própria tela do jogo.')

secao('9. Mercado de itens', 'O radar avisa quando um item está abaixo da média', 'mercado', [
    'Abra <b>Mercado</b> na barra lateral e ligue o monitor.',
    'Escolha os itens para observar pelo nome e, se quiser, um preço alvo em ouro ou gemas.',
    'A tabela mostra o menor anúncio, a média de 7 dias e o <b>ganho na revenda</b> já sem a taxa do jogo.',
    'Quando um item cai abaixo do alvo ou da média, o aviso <b>abre a compra já preenchida</b>.',
], 'Pedra comprada no Mercado fica presa na conta (não dá para anunciar de novo): o hub não conta revenda de pedra.')

secao('10. Pokémon à venda', 'Os anúncios com a maior nota na evolução final', 'mercado-pokemon', [
    'Na aba <b>Pokémon à venda</b>, escolha moeda, shiny, nota mínima e <b>Outland</b> (com, sem ou só Outland).',
    'Em <b>Mostrar primeiro</b>, ordene pela maior nota final ou pelo maior ganho em ouro ou em gemas.',
    'O <b>valor de mercado</b> vem das vendas reais dos últimos 30 dias; "na fila" quer dizer que o hub ainda vai ler.',
    'Ligue <b>Avisar quando aparecer</b> e escolha o ganho mínimo em ouro ou em gemas, ou a nota final: o aviso abre a compra.',
])

secao('11. Comprar no Mercado', 'Sempre com o seu clique em Confirmar', 'compra-anuncio', [
    'Aperte <b>Comprar</b> num anúncio da vitrine ou num item observado (compra em quantidade).',
    'Escolha a conta que vai comprar e confira o preço, a quantidade e o total.',
    'Aperte <b>Confirmar</b>. O hub manda o mesmo pedido da tela do jogo, respeitando a retenção de 2 min e o sorteio.',
    'Em Gemas, só com a opção ligada em <b>Preferências › Compras</b> (desligada por padrão).',
], 'O hub avisa quando o vendedor é uma conta sua. Se a conta pedir o código de duas etapas, a compra termina na janela do jogo.')

secao('Compra automática', 'Regras suas, só em ouro. Vem desligada', 'mercado-auto', [
    'Abra <b>Mercado › Compra automática</b> e marque o <b>ouro por dia</b> e quanto <b>nunca deixar abaixo</b>.',
    'Em <b>Regra nova</b>, escolha o item (ou pokémon shiny, P5 ou por nota), o preço máximo, a quantidade e a conta.',
    'Aperte <b>Criar regra</b> e ligue a chave no alto. O hub confere o Mercado a cada 30 s.',
    'Anúncio novo fica 2 min em retenção: o hub espera e entra no mesmo sorteio dos outros jogadores. Pode perder.',
    '<b>Pausar</b> segura uma regra; <b>Recomeçar</b> zera o contador para comprar de novo.',
], 'Compra no Mercado não se desfaz. Comece com quantidade e limite baixos. Nunca usa Gemas nem diamantes.')

secao('12. Precificar meus pokémon', 'Por quanto anunciar cada pokémon da conta', 'precos-meus', [
    'Abra <b>Mercado › Precificar meus pokémon</b> e escolha a conta.',
    'A lista traz os pokémon que podem ir ao Mercado (nível 50+ e nota 3,5+), com o <b>sugerido</b> em ouro e em gemas.',
    'Embaixo do sugerido, a faixa: da venda rápida ao mais alto. Passe o mouse para ver quanto você recebe sem a taxa.',
    'Pokémon com <b>Z-Move</b> ou <b>AoE</b> mostram também o valor "com os discos" (o sugerido mais o preço do disco no Mercado).',
    'Aperte <b>Simular</b> para abrir o simulador com o preço sugerido.',
], 'O preço vem das vendas reais dos últimos 30 dias (Tabela de Preços). Com o monitor do Mercado ligado, o hub lê as espécies que faltam.')

secao('13. Tendências de preço', 'A espécie está subindo ou caindo?', 'precos-tendencias', [
    'Abra <b>Mercado › Tendências de preço</b> e escolha ouro ou gemas.',
    'Cada espécie lida mostra as vendas, quantas por dia e o preço típico.',
    'A <b>tendência</b> compara pokémon de nota parecida nos últimos 7 dias contra os dias antes.',
    'A linha mostra o preço semana a semana, da mais antiga para a mais nova. Procure a espécie pelo nome.',
])

secao('14. Simular anúncio', 'Taxa, diária e quanto sobra, antes de anunciar', 'precos-simular', [
    'Abra <b>Mercado › Simular anúncio</b>. Escolha pokémon ou item, e ouro ou gemas.',
    'Digite o preço: o hub mostra a taxa do jogo, quanto você recebe e, no pokémon, a diária do anúncio.',
    'Em gemas, a taxa do pokémon é por faixa (13%, 10% e 7,5%): a tabela mostra cada faixa.',
    'Em <b>Quero receber</b>, digite o valor e o hub diz por quanto anunciar.',
], 'A diária do anúncio de pokémon é paga em ouro, à vista, mesmo no anúncio em gemas, e não volta se vender antes. O hub só calcula: anunciar é com você.')

secao('15. Finanças: Extrato', 'O que entrou e saiu de ouro, gemas e diamantes', 'financas-extrato', [
    'Abra <b>Finanças › Extrato</b> na barra lateral.',
    'Escolha a conta (ou todas) e o período: 7, 30 ou 90 dias.',
    'O gráfico mostra o que entrou e o que saiu em cada dia; as tabelas separam por categoria: caça, vendas no Mercado e ao NPC, '
    'loja de ouro, compras no Mercado e diamantes do voto e do Discord.',
    'Tudo fica no seu PC, em dados/livro-caixa.json.',
])

secao('16. Finanças: Lucro realizado', 'Quanto cada revenda deu de verdade', 'financas-lucro', [
    'Abra <b>Finanças › Lucro realizado</b>.',
    'Cada venda no Mercado aparece ligada à compra do mesmo item, com o lucro já sem a taxa do jogo.',
    'Quando só há uma compra possível, o hub liga sozinho. Nas outras, escolha a compra na lista.',
    'Para desfazer uma ligação, use <b>Desligar</b>.',
])

secao('17. Finanças: Comparar contas', 'As contas lado a lado', 'financas-comparar', [
    'Abra <b>Finanças › Comparar contas</b>.',
    'A tabela mostra, por conta: tempo online, XP e XP/h, ouro da caça e ouro/h, vendas, gasto e o resultado em ouro.',
    'No fim da linha: capturas, shinies e quedas no período. Use para ver qual conta rende mais e qual cai mais.',
], 'Com menos de 15 minutos online no período, o ritmo por hora fica em branco.')

secao('18. Shiny e drops raros', 'A galeria da conta', 'galeria', [
    'Abra <b>Shiny e drops raros</b> em Sua conta.',
    'Cada shiny capturado, shiny de ovo e drop raro aparece com data, conta e hunt.',
    'Filtre por tipo, conta e período, ou busque pelo nome.',
])

secao('19. Diamantes do Discord', 'Resgatar o código do servidor oficial', 'conta-discord', [
    'No Discord do jogo, copie o código do canal <b>#reedem-codes</b> (tag IDLE ou convites).',
    'Na janela da conta, abra a aba <b>Discord</b>, cole o código e aperte <b>Resgatar</b>.',
    'A aba mostra o que o jogo respondeu e como está a tag IDLE.',
], 'O hub não entra no seu Discord, não clica no bot e não lê o seu privado. O código vale uma vez só.')

secao('20. Votar no IdleHub', 'A página de voto já ligada à conta certa', 'voto', [
    'Abra <b>Votar</b> na barra lateral. Cada conta mostra quando o voto libera.',
    'Aperte <b>Abrir o voto</b>: a página abre numa janela do hub, com o login daquela conta.',
    'O nick já vem copiado: cole na página e vote.',
    'Prefere o seu navegador? Use <b>No navegador</b>.',
], 'O hub não preenche nada nem vota por você.')

secao('21. Preferências', 'Idioma, temas, avisos, compras e ícones', 'prefs', [
    'Abra <b>Hub › Preferências</b> e escolha a seção na lista da esquerda.',
    'Em <b>Aparência</b>, escolha o idioma (português, inglês ou espanhol) e o tema de cor.',
    '<b>Ícones de reserva</b> (ligado): só quando o ícone do jogo não carrega, o hub usa o sprite do PokeAPI.',
    'Ligue ou desligue os avisos, o Discord e o Telegram, as compras em Gemas e o ícone na bandeja.',
])

secao('22. Apoie o projeto', 'O hub é gratuito; qualquer doação é bem-vinda', 'apoie', [
    'Aperte <b>♥ Apoie</b> no topo da tela.',
    'Aponte a câmera do app do banco para o QR Code, ou copie o Pix copia e cola ou a chave.',
    'Confira o nome (Anderson Lucas Moreira) no app do banco antes de confirmar.',
], 'Doar não libera nada a mais: todas as funções são para todo mundo. A doação é para o software: o autor nunca troca '
   'doação por pokémon, item, ouro ou serviço no jogo.')

# ---------- problemas comuns ----------
c.setFillColor(FUNDO_FAIXA)
c.rect(0, A - 64, L, 64, stroke=0, fill=1)
c.setFillColor(DESTAQUE)
c.setFont('Sans-B', 20)
c.drawString(MARGEM, A - 38, 'Problemas comuns')
linhas = [
    ('"sessão vencida: refaça a captura"', 'Aperte Adicionar conta e entre de novo.'),
    ('"pausada: aberta em outro lugar"', 'Feche o jogo no navegador e aperte Retomar.'),
    ('"limite de contas online na rede"', 'Alguém da casa está com contas online; o limite é 4 por rede.'),
    ('"BLOQUEIO do servidor"', 'Desligue VPN ou proxy; o jogo bloqueia essas conexões.'),
    ('Verificação de humano (aba com ?)', 'Aperte Ver o jogo e confirme. O hub nunca responde por você.'),
    ('Telinha de live preta', 'Entre na plataforma pelo botão do hub; algumas lives demoram alguns segundos.'),
    ('Valor de mercado "na fila"', 'Normal: o hub lê a Tabela de Preços aos poucos, do topo da lista para baixo.'),
]
y = A - 100
for a, b in linhas:
    c.setFont('Sans-B', 11)
    c.setFillColor(TINTA)
    c.drawString(MARGEM, y, a)
    c.setFont('Sans', 11)
    c.drawString(MARGEM + 300, y, b)
    c.setStrokeColor(HexColor('#dde1ee'))
    c.line(MARGEM, y - 9, L - MARGEM, y - 9)
    y -= 34
y -= 10
texto(['Dúvidas, sugestões e bugs: abra uma <i>issue</i> no GitHub do projeto ou escreva para andersonlucasmb@gmail.com.'],
      MARGEM, y, L - 2 * MARGEM - 200, corpo, numerar=False)
c.drawImage(QR, L - MARGEM - 150, 40, 150, 150)
c.setFont('Sans', 9)
c.setFillColor(SUAVE)
c.drawCentredString(L - MARGEM - 75, 30, 'Pix para apoiar o projeto')
rodape()
c.showPage()
c.save()
print('ok', pagina[0], 'páginas')
