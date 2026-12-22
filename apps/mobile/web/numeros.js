/* global window */
// Número inteiro digitado num campo de texto. Aceita só dígitos ou milhares bem separados ("1.000.000", "1,000,000",
// "1 000 000"); qualquer outra coisa é null. O campo do tipo number não serve: ele come um dos pontos de "1.000.000"
// e o valor vira 1.
window.lerInteiroDigitado = (texto) => {
  const t = String(texto ?? '').trim();
  if (!/^\d+$/.test(t) && !/^\d{1,3}(?:\.\d{3})+$/.test(t) && !/^\d{1,3}(?:,\d{3})+$/.test(t) && !/^\d{1,3}(?:\s\d{3})+$/.test(t)) return null;
  const n = Number(t.replace(/\D/g, ''));
  return Number.isSafeInteger(n) ? n : null;
};
