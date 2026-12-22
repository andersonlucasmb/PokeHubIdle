<h1 align="center">PokeHubIdle</h1>

<p align="center">
  Suas contas do <a href="https://pokeidle.io">PokeIdle</a> caçando num lugar só, no PC ou no celular,<br>
  sem deixar o jogo aberto em várias abas.
</p>

<p align="center">
  <a href="https://github.com/andersonlucasmb/pokehubidle/releases"><b>Baixar</b></a> ·
  <a href="#como-instalar">Como instalar</a> ·
  <a href="#primeiros-passos">Primeiros passos</a> ·
  <a href="CHANGELOG.md">O que mudou</a> ·
  <a href="#perguntas-frequentes">Dúvidas</a>
</p>

![Tela principal do PokeHubIdle no PC, em modo demonstração](docs/imagens/pc-principal.png)

> **Projeto de fã, gratuito e não oficial.** Não tem ligação, patrocínio nem aprovação do Pokeidle.io, da Nintendo, da
> Game Freak, da Creatures ou da The Pokémon Company. As imagens desta página são do modo demonstração, com contas e
> ícones de exemplo.

## O que ele faz

O PokeHubIdle mantém a conexão das suas contas com o jogo sem carregar a tela dele, o que gasta bem menos memória e
bateria. A partir daí ele mostra, calcula e avisa:

- **Acompanha todas as contas:** nível, hunt, XP e ouro por hora, poções, bolas, shinies e drops raros.
- **Diz onde caçar:** as hunts liberadas em ordem de XP, ouro, shiny ou drops da Outland, com o risco de cada uma.
- **Avisa quando precisa de você:** conta que caiu, verificação de humano, estoque acabando, Depot cheio, shiny.
- **Reabastece poções e bolas** com ouro, dentro do limite que você definir.
- **Compra no Mercado pelas suas regras:** o item ou o pokémon, até o preço que você marcar. Vem desligado e só gasta ouro.
- **Abre lives da Twitch e da Kick** para juntar pontos de canal. Vem desligado; veja o [aviso](#lives-da-twitch-e-da-kick).

São dois apps, com funções diferentes:

| | PC (Windows e Linux) | Celular (Android) |
|---|:---:|:---:|
| Contas, avisos e troca de hunt | ✔ | ✔ |
| Onde caçar | ✔ | ✔ |
| Reabastecer poções e bolas | ✔ | ✔ |
| Lives | ✔ | ✔ |
| Mercado, preços e simulador de anúncio | ✔ | |
| Compra automática no Mercado, pelas suas regras | ✔ | |
| Finanças, histórico e galeria de shinies | ✔ | |
| Avisos no Discord e no Telegram | ✔ | |
| Votar, Passe de Batalha, Torre e Guerra de Guilds | ✔ | |
| Funciona com a tela apagada | | ✔ |

| Onde caçar (PC) | App do celular |
|---|---|
| ![Lista de hunts em ordem de XP por hora](docs/imagens/pc-onde-cacar.png) | ![Telas Contas, Lives e Ajustes do app](docs/imagens/celular.png) |

## Como instalar

Baixe sempre pela página de [**versões**](https://github.com/andersonlucasmb/pokehubidle/releases). As do PC têm o nome
"para PC" e as do Android, "para celular".

### Windows

1. Baixe `PokeHubIdle-…-instalador.exe` e abra. Ele se atualiza sozinho.
2. Se aparecer **"O Windows protegeu o computador"**, clique em **Mais informações › Executar assim mesmo**. O aviso
   aparece porque o programa não tem a assinatura digital paga.

Prefere não instalar? Baixe `PokeHubIdle-…-portatil.exe`, coloque numa pasta sua e abra.

### Linux

Baixe o `.AppImage` ou o `.deb`. É preciso ter o GNOME Keyring ou o KWallet, que guardam as contas cifradas.

### Celular Android (7.0 ou mais novo)

1. No celular, baixe `PokeHubIdle-….apk` e abra o arquivo.
2. O Android pede para permitir a instalação por essa fonte: permita só para isso.
3. Se o Play Protect avisar que o app é desconhecido, toque em **Mais detalhes › Instalar mesmo assim**. Ele não está na
   Play Store.
4. Para atualizar, instale a versão nova **por cima**, sem desinstalar. Suas contas continuam lá.

Em aparelhos Xiaomi/Redmi, abra **Ajustes › Tela apagada** no app e deixe a bateria "Sem restrições", para o sistema não
fechar o app.

## Primeiros passos

1. Abra o app e leia as regras do jogo que ele mostra.
2. Toque em **Adicionar conta** e entre no PokeIdle normalmente, na janela que abrir. O login é sempre feito por você.
3. A conta aparece online. Repita para as outras, até o limite de **4 contas**.
4. Aperte **Onde caçar?** para ver a melhor hunt de agora.

Para jogar no navegador, aperte **Pausar** antes e **Retomar** depois: o jogo só aceita cada conta aberta em um lugar.

Quer o passo a passo completo?
[Tutorial do PC em PDF](apps/desktop/docs/tutorial.pdf) · [Guia do PC](apps/desktop/README.md) · [Guia do celular](apps/mobile/README.md)

## Regras que você precisa seguir

Os [Termos do PokeIdle](https://pokeidle.io/terms) valem para quem usa o app. O resumo abaixo é da versão de 14/12/2026;
vale sempre o que está no site.

- **Até 4 contas por pessoa**, somando PC e celular, e até 4 por rede.
- **Declare suas contas** no Grupo de Vínculo do jogo.
- **Não use VPN, proxy nem servidor na nuvem.** Isso pode dar banimento.
- **Verificação de humano:** quando o jogo pedir, quem responde é você. O app para e avisa.

### O que o app nunca faz

- Entrar na conta, resolver captcha ou responder à verificação de humano por você.
- Gastar diamantes.
- Comprar no Mercado por conta própria: ou é o seu clique, ou é uma regra que você criou e ligou. Anunciar, nunca.
- Resgatar pontos de canal da Twitch ou da Kick por você.
- Passar de 4 contas, ou esconder a sua conexão.

### Lives da Twitch e da Kick

Esta função vem **desligada**. Os termos da [Twitch](https://www.twitch.tv/p/legal/terms-of-service/) e da
[Kick](https://kick.com/terms-of-service) proíbem acesso automatizado, e assistir pelo app pode ser visto assim. O risco é
de punição na sua conta da Twitch ou da Kick. Só ligue se aceitar esse risco.

## Seus dados e sua segurança

- **Tudo fica no seu aparelho.** O projeto não tem servidor e não recebe seus dados.
- **O acesso às contas fica cifrado**, protegido pelo sistema do PC ou do celular. O app não guarda a sua senha.
- **O relatório de erro** não leva senhas, sessões, e-mails nem nicks. Você vê o texto antes, e nada é enviado sozinho.
- **Nunca cole comandos no Console do navegador nem envie a sua sessão a ninguém.** Quem pede isso está aplicando golpe.
- **Baixe só desta página.** Cada versão traz o arquivo `SHA256SUMS.txt`, para conferir se o download está íntegro.

Achou uma falha de segurança? Veja [como avisar](SECURITY.md).

## Perguntas frequentes

<details>
<summary><b>Posso ser banido por usar?</b></summary>

Os Termos do PokeIdle permitem automação que siga as mesmas regras de quem joga na mão, e o app foi feito para respeitar
esses limites. Mesmo assim, ele não é oficial: ninguém pode garantir isso no lugar do jogo, e as regras podem mudar.
</details>

<details>
<summary><b>Apareceu "aberta em outro lugar". O que faço?</b></summary>

A conta está aberta no navegador, no outro app ou em outro aparelho. Feche lá e aperte **Retomar**.
</details>

<details>
<summary><b>Apareceu "sessão vencida".</b></summary>

Aperte **Adicionar conta** e entre de novo na mesma conta.
</details>

<details>
<summary><b>Posso usar o PC e o celular ao mesmo tempo?</b></summary>

Pode, com contas diferentes em cada um. A mesma conta não fica nos dois, e o limite de 4 soma os dois aparelhos.
</details>

<details>
<summary><b>Apareceu "bloqueio do servidor".</b></summary>

Desligue a VPN ou o proxy. O jogo bloqueia essas conexões.
</details>

<details>
<summary><b>Já uso uma versão antiga e não aparece atualização.</b></summary>

Até a 1.3.1 (PC) e a 2.2.1 (celular), os apps procuravam a atualização em outro endereço. Baixe a versão nova por aqui
uma vez e instale por cima; as próximas são avisadas pelo app. No portátil, coloque o arquivo novo na mesma pasta do
antigo, para manter as contas.
</details>

<details>
<summary><b>Tem para iPhone ou Mac?</b></summary>

Não. Só Windows, Linux e Android.
</details>

<details>
<summary><b>É pago?</b></summary>

Não. É gratuito, com o código aberto, e doar não libera nada a mais.
</details>

## Ajuda e contato

- **Problema ou ideia:** abra uma [issue](https://github.com/andersonlucasmb/pokehubidle/issues). No app, **Relatar um
  problema** prepara o relatório para anexar.
- **Quer ajudar no código?** Veja [CONTRIBUTING.md](CONTRIBUTING.md).
- **Quer apoiar?** O botão **♥ Apoie**, no app, mostra o Pix do projeto.

Feito por **Anderson Lucas Moreira**. Código sob a [licença MIT](LICENSE). Pokémon e os nomes e imagens das criaturas
pertencem aos seus donos; este repositório não traz imagens, código nem dados do jogo.
