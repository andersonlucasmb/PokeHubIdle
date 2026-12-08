# Uso: python3 docs/gerar-tutorial.py <pasta dos prints 1366x768> docs/tutorial.pdf app/janela/apoie-pix.png
"""Tutorial em PDF do PokeIdle Hub, com prints do modo demonstração (contas e números de mentira)."""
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
TINTA = HexColor('#1f2a2c')
SUAVE = HexColor('#5b6b6e')
DESTAQUE = HexColor('#b5651d')
FUNDO_FAIXA = HexColor('#f3ede4')

corpo = ParagraphStyle('corpo', fontName='Sans', fontSize=10.5, leading=15, textColor=TINTA)
passo = ParagraphStyle('passo', parent=corpo, leftIndent=16, bulletIndent=0, spaceAfter=5)
nota = ParagraphStyle('nota', parent=corpo, fontSize=9, leading=12.5, textColor=SUAVE)

c = canvas.Canvas(SAIDA, pagesize=(L, A))
c.setTitle('PokeIdle Hub — tutorial')
c.setAuthor('Anderson Lucas Moreira')
c.setSubject('Como usar o PokeIdle Hub')
pagina = [0]


def rodape():
    pagina[0] += 1
    c.setFont('Sans', 8)
    c.setFillColor(SUAVE)
    c.drawString(MARGEM, 18, 'PokeIdle Hub · projeto não oficial, sem ligação com o Pokeidle.io nem com a The Pokémon Company · prints do modo demonstração')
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
    c.setStrokeColor(HexColor('#c9c2b6'))
    c.rect(MARGEM, topo - alt_img, larg_img, alt_img, stroke=1, fill=0)
    x = MARGEM + larg_img + 22
    y = texto(passos, x, topo, L - x - MARGEM)
    if obs:
        texto([obs], x, y - 6, L - x - MARGEM, nota, numerar=False)
    rodape()
    c.showPage()


# ---------- capa ----------
c.setFillColor(HexColor('#22383b'))
c.rect(0, 0, L, A, stroke=0, fill=1)
c.setFillColor(HexColor('#f2b632'))
c.setFont('Sans-B', 40)
c.drawString(MARGEM + 10, A - 150, 'PokeIdle Hub')
c.setFillColor(HexColor('#e9efe6'))
c.setFont('Sans', 18)
c.drawString(MARGEM + 10, A - 185, 'Tutorial: como instalar e usar, passo a passo')
c.drawImage(f'{PRINTS}/1366x768-principal.png', L - MARGEM - 410, 70, 410, 410 * 768 / 1366)
capa = ParagraphStyle('capa', parent=corpo, textColor=HexColor('#cfdad6'), fontSize=11, leading=16)
texto([
    'Mantém as suas contas do PokeIdle caçando sem abrir o jogo no navegador, mostra onde caçar, '
    'acompanha conta, mercado e lives, e muda as automações do próprio jogo.',
    'Feito por <b>Anderson Lucas Moreira</b> (PernasTortas no PokeIdle) · andersonlucasmb@gmail.com',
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
    '<b>Baixe o projeto</b> do GitHub (botão Code &gt; Download ZIP) e descompacte numa pasta sua, por exemplo Documentos\\pokeidle-hub.',
    '<b>Instale o Node.js</b> (versão 20 ou mais nova) pelo site nodejs.org, se ainda não tiver.',
    '<b>Dê dois cliques em iniciar.bat.</b> Na primeira vez ele baixa o que falta (1 a 3 minutos). Depois, abre direto.',
    '<b>Aperte Adicionar conta</b>, entre no PokeIdle na janela que abrir (com o captcha, como sempre) e pronto: '
    'a conta aparece online no topo. Repita para até 4 contas.',
], MARGEM, A - 90, col)
texto([
    '<b>Rode só no seu PC</b>, na internet de casa ou nos dados móveis. Nunca em VPS, servidor na nuvem, VPN ou proxy: '
    'os Termos do jogo proíbem e isso dá banimento.',
    '<b>A sessão vale como senha.</b> Fica só no seu PC, cifrada pelo Windows. Ninguém deve pedir que você cole comandos '
    'no Console do navegador ou envie a sua sessão: é golpe.',
    '<b>Limites do jogo:</b> até 4 contas por pessoa e 4 por rede. O hub recusa a 5ª conta.',
    '<b>O hub nunca</b> gasta diamantes ou gemas, compra, vende ou anuncia no Mercado, nem troca a hunt sem o seu clique '
    '(a não ser para voltar à mesma hunt depois de desmaiar, se você ligar).',
], MARGEM + col + 30, A - 90, col, ParagraphStyle('reg', parent=passo), numerar=False)
rodape()
c.showPage()

secao('1. A tela principal', 'A conta caçando ao vivo, o ritmo por hora e as lives', 'principal', [
    'No topo ficam as contas: clique numa para ver a dela. A estrela marca a conta principal.',
    'Ao lado do nome aparece se a conta é <b>VIP</b> (e por quanto tempo) ou "sem VIP".',
    'O visor mostra o pokémon que está caçando, o selvagem da vez e o que acabou de acontecer.',
    'Os quadros mostram poções e bolas (quanto tempo duram), o tempo online e XP, ouro e abates por hora.',
    '<b>Ver o jogo</b> troca o visor pela tela oficial; <b>Pausar</b> solta a conta para você jogar no navegador.',
    'À direita, as lives da Twitch e da Kick com os pontos de canal. Elas vêm <b>desligadas</b>: '
    '<b>Ligar as lives</b> mostra antes um aviso sobre os termos da Twitch e da Kick. Na Kick, o Automático espera de 30 s a 2 min '
    'antes de abrir cada live. Marque a ★ nos canais em que você é sub; o login, o modo leve e o baú ficam em <b>⚙ Opções</b>.',
], 'Parar tudo, no topo, trava qualquer comando para o jogo na hora. O botão de desligar fecha o hub inteiro.')

secao('2. O menu', 'Tudo o que o hub faz, em grupos', 'menu', [
    'Aperte <b>Menu</b> no canto de cima.',
    '<b>Caçar</b>: Onde caçar por XP, por shiny ou na Outland.',
    '<b>Sua conta</b>: Resumo, XP, capturas, estoque, bolsa, tempo online, relógios e Automações do jogo.',
    '<b>Mercado</b>: itens observados e pokémon à venda. <b>Hub</b>: Preferências (temas, avisos) e o registro.',
    'Os links do pokeidleguide.io abrem no navegador.',
], 'Dá para andar no menu pelas setas do teclado.')

secao('3. Onde caçar', 'As hunts liberadas em ordem de XP/h, ouro/h ou shiny/h', 'caca-xp', [
    'Escolha o pokémon no topo (por padrão, o que está caçando agora).',
    'Troque a ordem em <b>XP/h, Ouro/h, Shiny/h</b> ou <b>Outland</b>.',
    'O quadro claro compara a hunt de agora com a melhor da lista.',
    'A coluna <b>Risco</b> avisa se o pokémon apanha demais ou desmaia naquela hunt.',
    'Aperte <b>Ir</b> para levar a conta para a hunt. A troca é sempre você quem faz.',
], 'Os números são sem bônus (VIP, lives, boosts): eles multiplicam todas as hunts por igual e não mudam a ordem.')

secao('4. Farmar na Outland', 'Drops raros: Boss Token, fragmentos e ossos', 'caca-outland', [
    'No Onde caçar, aperte <b>Outland</b>.',
    'O quadro mostra a sua Outland (o degrau e o multiplicador) e se o seu nível já libera a próxima.',
    'A coluna <b>Outland</b> mostra o degrau da conta em cada hunt de lá, como o jogo escreve.',
    'A lista vem na ordem dos abates por hora: na Outland, quem mata mais rápido acha mais drops raros.',
    'Para subir de degrau, troque no seletor da Outland, no Mapa do jogo.',
])

secao('5. Conta', 'Resumo, XP, capturas, estoque e bolsa', 'conta-capturas', [
    'Aperte <b>Conta</b> na tela principal ou escolha uma aba no menu.',
    '<b>Capturas</b> lista o que a conta pegou, com a chance de captura e de shiny agora (com os bônus).',
    '<b>Estoque</b> mostra quanto tempo duram as poções e as bolas no ritmo da última hora.',
    '<b>Bolsa</b> mostra quanto vale o que você tem, pela média do mercado.',
    'Troque de aba pelas setas do teclado ou clicando.',
])

secao('6. Automações do jogo', 'Bola, poção e revive automáticos, pelo hub', 'automacoes', [
    'Aperte <b>Automações</b> na tela principal (ou no menu, em Sua conta).',
    '<b>Arremessar bola</b>: desligada, sem parar ou até capturar. Só funciona com VIP, como no jogo.',
    'Clique nas bolas, poções e revives para marcar quais o jogo pode usar. O número é quanto você tem.',
    'Ajuste em quanto de vida a poção entra (de 10% a 100%).',
    'São as mesmas opções do painel de automações do jogo, mudadas pelo mesmo comando.',
], 'Com a tela do jogo aberta no hub, mude pela própria tela do jogo.')

secao('7. Mercado de itens', 'O radar avisa quando um item está abaixo da média', 'mercado', [
    'Abra <b>Mercado</b> no menu e ligue o monitor.',
    'Escolha os itens para observar pelo nome e, se quiser, um preço alvo em ouro ou gemas.',
    'A tabela mostra o menor anúncio, a média de 7 dias e o <b>ganho na revenda</b> já sem a taxa do jogo.',
    'Quando um item cai bem abaixo da média, o hub avisa.',
], 'O mercado é só lido. O hub nunca compra, vende nem anuncia.')

secao('8. Pokémon à venda', 'Os anúncios com a maior nota na evolução final', 'mercado-pokemon', [
    'Na aba <b>Pokémon à venda</b>, escolha moeda, shiny, nota mínima e <b>Outland</b> (com, sem ou só Outland).',
    'Aperte <b>Ler agora</b>. Com duas contas online, o radar lê no dobro da velocidade.',
    'Em <b>Mostrar primeiro</b>, ordene pela maior nota final ou pelo maior ganho em ouro ou em gemas.',
    'O <b>valor de mercado</b> vem das vendas reais dos últimos 30 dias; "na fila" quer dizer que o hub ainda vai ler.',
])

secao('9. Preferências', 'Idioma, temas, avisos e bandeja', 'prefs', [
    'Abra <b>Preferências</b> no menu.',
    'Em <b>Aparência</b>, escolha o idioma (português, inglês ou espanhol) e um dos temas de cor (o Clássico é o primeiro).',
    'Ligue ou desligue os avisos e o ícone na bandeja do Windows.',
])

secao('10. Apoie o projeto', 'O hub é gratuito; qualquer doação é bem-vinda', 'apoie', [
    'Aperte <b>♥ Apoie</b> no topo da tela.',
    'Aponte a câmera do app do banco para o QR Code, ou copie o Pix copia e cola ou a chave.',
    'Confira o nome (Anderson Lucas Moreira) no app do banco antes de confirmar.',
], 'Doar não libera nada a mais: todas as funções são para todo mundo.')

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
    c.setStrokeColor(HexColor('#e2dccf'))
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
