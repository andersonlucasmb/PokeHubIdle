# shared/

Conteúdo comum às duas aplicações que **não é código de aplicação**:

- `specifications/` — especificações e listas de referência (ex.: `nucleo-compartilhado.json`, os pares de módulos que devem ficar idênticos).
- `fixtures/` — dados de entrada e resultados esperados usados pelos testes das duas aplicações (fórmulas, contratos).

O código comum continua dentro de cada aplicação, igual por cópia: `node tools/verificar-nucleo.mjs` confere.
