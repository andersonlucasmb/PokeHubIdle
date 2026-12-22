// Os dados do jogo no celular: o armazém vem de quem chama e o motor do cercado é o do app (dados-do-jogo.js).
import * as comum from './dados-do-jogo.js';
import { novoMotor } from './motor-js.js';

export const { MODULOS, carregarTabelaDeMapas } = comum;
export const carregarJogo = (o) => comum.carregarJogo({ novoMotor, ...o });
