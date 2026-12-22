// Gravação segura dos arquivos de dados: escreve num .tmp e troca de nome no fim. Se o PC desligar no meio
// (queda de energia, Windows reiniciando), o arquivo antigo continua inteiro em vez de ficar cortado
// (um JSON cortado era lido como "primeira vez" e o histórico daquele arquivo se perdia).
import { renameSync, writeFileSync } from 'node:fs';

export function escreverSeguro(arquivo, texto) {
  const tmp = `${arquivo}.tmp`;
  writeFileSync(tmp, texto);
  renameSync(tmp, arquivo);
}
