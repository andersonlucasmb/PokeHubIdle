# Guia do PokeHubIdle para celular

[← Página do projeto](../../README.md) · [O que mudou](../../CHANGELOG.md)

App para celular Android que mantém as suas contas do PokeIdle caçando **sem abrir o jogo**, direto do celular,
sem depender do PC: o farm das contas, Onde caçar, as Lives e o Reabastecer de poções e bolas.
A [versão para PC](../desktop/README.md) tem mais funções: mercado, vitrine, Bolsa, galeria, Passe, chocadeira, Torre, Guerra, objetivos, finanças, Discord e Telegram.

> **Projeto não oficial, feito por um jogador.** Não tem ligação, patrocínio nem aprovação do Pokeidle.io (FASI Sistemas e Tecnologias), não é o Idle Hub nem o Deck oficiais do jogo, e não tem ligação com a Nintendo, a Game Freak, a Creatures ou a The Pokémon Company.

## Instalar

1. Na página de [**versões**](https://github.com/andersonlucasmb/pokehubidle/releases), abra a mais nova "para celular" e baixe `PokeHubIdle-<versão>.apk` no celular.
2. Abra o arquivo. O Android vai pedir para **permitir instalar apps desta fonte** (o navegador ou o gerenciador de arquivos): permita só para isso.
3. O **Play Protect** pode avisar que o app é desconhecido (ele não está na Play Store). Toque em **Mais detalhes › Instalar mesmo assim**. O código está todo aqui para quem quiser conferir, e cada versão publica o SHA-256 do APK.
4. Nas próximas versões, o app avisa e o botão **Ajustes › Versão e novidades › Baixar o APK** baixa a nova; instale por cima (o login continua). Instalar é sempre você.

No Redmi/Xiaomi (MIUI): em **Ajustes › Tela apagada**, deixe a bateria "Sem restrições" e o Início automático ligado, para o Android não fechar o app com a tela apagada.

## O que faz e o que não faz

| Faz | Não faz (nunca) |
| --- | --- |
| Mantém as contas caçando pela conexão leve, com os mesmos comandos da tela do jogo | Responder a verificação de humano, fazer login ou resolver captcha por você |
| Avisa no celular o que pede a sua atenção (com o botão **Ver o jogo** na verificação de humano) | Gastar diamantes, comprar incubadora, lâmpada ou Passe Premium |
| Reabastece poções e bolas com ouro, dentro dos seus limites | Comprar no Mercado, anunciar, vender ou sacrificar pokémon |
| Toca as lives oficiais da Twitch e da Kick com um player de verdade, mudo | Assistir live sem player, resgatar pontos de canal por você |
| Mostra o Depot e a Coleção, os treinadores online e o ritmo de cada conta | Rodar em VPN, VPS ou proxy; passar de 4 contas |

## Regras do jogo que valem para você

Termos do PokeIdle, versão de 14/12/2026 (vale sempre o que está nos [Termos](https://pokeidle.io/terms)):

- **Até 4 contas por pessoa, somando o celular e o PC.** Na mesma rede, no máximo 4 conectadas ao mesmo tempo; mais de 4 no mesmo aparelho conta como multiconta. Se o hub do PC e o app do celular estão na mesma casa, eles somam.
- **Grupo de Vínculo:** as suas contas precisam estar declaradas no Grupo de Vínculo do jogo. O app pergunta antes de cada conta nova.
- **Sem VPN, VPS ou proxy.** O app avisa quando o Android mostra uma VPN, mas não troca a sua rede.
- **Verificação de humano:** quando o jogo pede, as ações daquela conta param até você confirmar no jogo. O app para de mandar comandos por ela e avisa; quem confirma é você.

Na primeira abertura, o app mostra essas regras e pede que você confirme que leu.

## As telas

- **Contas:** um cartão por conta, com a hunt, o nível, os pokémon em campo, XP, ouro e abates por hora, drops raros e estoque. **Trocar hunt** fica no cartão; em **Mais** estão os detalhes, **Planejar a ausência** e as automações do jogo.
- **Onde caçar:** as hunts liberadas em ordem de XP, ouro, shiny ou drops da Outland, com o risco de cada uma. A troca é sempre com o seu toque.
- **Lives:** até 4 no total, cada conta com o próprio login. Vêm desligadas, e o **baú da Twitch** também: ligue só se quiser. Leia antes o [aviso](../../README.md#lives-da-twitch-e-da-kick).
- **Ajustes:** reabastecer, avisos, drops raros, tema, idioma, economia, tela apagada, cópia de segurança e **Relatar um problema**.

**Parar tudo**, no topo, trava qualquer comando para o jogo até você tocar em Retomar.

## Para o celular não esquentar

- Em **Ajustes › Economia**, deixe **Ver o jogo** no modo ULTRA.
- Em **Lives**, deixe ligado **Fechar o chat entre as leituras** e use 160p.
- Quanto menos lives abertas, menos calor, bateria e internet. Acima de 45 °C, o app avisa.

## Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| O app fecha com a tela apagada | Em **Ajustes › Tela apagada**, deixe a bateria "Sem restrições" e ligue o Início automático |
| "Aberta em outro lugar" | Feche a conta no navegador ou no PC e toque em **Conectar** |
| "Sessão vencida" | Toque em **Adicionar conta** e entre de novo |
| As lives param com o app minimizado | Em **Lives**, permita **Sobrepor a outros apps** |
| "App não instalado" ao atualizar | Baixe de novo pela página de versões. Não desinstale o atual: isso apaga as contas salvas |

## Seus dados

O acesso às contas fica cifrado no cofre do próprio aparelho, e nunca aparece na tela, no registro ou na cópia de segurança. O projeto não tem servidor.
