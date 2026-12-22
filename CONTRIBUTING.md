# Como contribuir

Achou um erro ou tem uma ideia? Abra uma [issue](https://github.com/andersonlucasmb/pokehubidle/issues). Para mudar o
código, siga abaixo.

## Como o projeto está organizado

| Pasta | O que tem |
|---|---|
| `apps/desktop` | App para PC: Electron e JavaScript. `src/` é o núcleo, `app/` é a janela |
| `apps/mobile` | App para Android: Capacitor, JavaScript e Java. `nucleo/` é o núcleo, `web/` são as telas |
| `shared` | Casos de teste usados pelos dois apps |
| `tools` | Conferências, changelog e publicação |

Cada app tem o próprio `package.json`. Parte do núcleo é igual nos dois, por cópia: a lista está em
`shared/specifications/nucleo-compartilhado.json`. Mudou um desses arquivos, copie para o outro app.

## Rodar

Você precisa do Node 22 ou mais novo. Para montar o APK, também do JDK 21 e do Android SDK.

```bash
npm run desktop:install && npm run desktop:start   # abre o app do PC
npm run mobile:install && npm run mobile:test      # testes do app do celular
npm run lint:install && npm run all:validate       # tudo: núcleo, changelog, testes e lint
```

Para abrir o app do PC com contas de mentira, use a variável de ambiente `HUB_DEMO=1`.

## Antes de enviar

1. Rode `npm run all:validate`. Correção de erro vem com um teste que falhava antes.
2. Diga se a mudança é do PC, do celular ou dos dois.
3. Mudou algo que o usuário percebe? Escreva nas Novidades (`apps/desktop/src/novidades.js` ou
   `apps/mobile/nucleo/app/versoes.js`) e rode `npm run changelog`.
4. Nunca envie a pasta `dados/`, `.env`, chaves, tokens ou webhooks de verdade.
5. Dependência nova precisa de motivo, licença compatível e origem confiável.

## O que não entra

O projeto segue os Termos do PokeIdle. Não aceitamos mudanças que façam login ou resolvam captcha pelo usuário, gastem
diamantes, comprem no Mercado fora do clique ou das regras do usuário, usem VPN ou proxy, ou passem do limite de 4 contas.
