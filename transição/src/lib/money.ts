// Lê um valor em reais digitado à mão. Aceita "12,50", "12.50", "1.250", "1.250,00", "R$ 1.250,5".
// Regra: ponto e vírgula valem como separador de centavos; só vira milhar quando
// há 3 dígitos depois do ponto ("1.250" = 1250) ou os dois sinais aparecem ("1.250,00").
// Devolve NaN se não der para entender.
// Teto: acima de 1 bilhão é considerado erro de digitação.
export const MAX_MONEY = 1_000_000_000;

export function parseMoney(input: string): number {
  const text = input.replace(/R\$|\s/g, "");
  if (!text || !/^\d[\d.,]*$/.test(text)) return NaN;

  const lastComma = text.lastIndexOf(",");
  const lastDot = text.lastIndexOf(".");
  let normalized: string;

  if (lastComma >= 0 && lastDot >= 0) {
    // Os dois aparecem: o que vem por último é o decimal, o outro é milhar.
    const decimalSep = lastComma > lastDot ? "," : ".";
    const thousandSep = decimalSep === "," ? "." : ",";
    if (text.split(decimalSep).length > 2) return NaN;
    // Milhar só em grupos de 3 dígitos ("1.2,3" e "1,5.0" são inválidos).
    const intPart = text.slice(0, text.lastIndexOf(decimalSep));
    const groups = intPart.split(thousandSep);
    if (groups[0].length < 1 || groups[0].length > 3 || !groups.slice(1).every(g => g.length === 3)) return NaN;
    if (text.slice(text.lastIndexOf(decimalSep) + 1).includes(thousandSep)) return NaN;
    normalized = text.split(thousandSep).join("").replace(decimalSep, ".");
  } else if (lastComma >= 0) {
    // Só vírgula: decimal (uma vez só).
    if (text.split(",").length > 2) return NaN;
    // "1,234" é ambíguo (1,23 ou 1234): não adivinha, pede para corrigir.
    if (/^\d{1,3},\d{3}$/.test(text)) return NaN;
    normalized = text.replace(",", ".");
  } else if (lastDot >= 0) {
    const parts = text.split(".");
    const last = parts[parts.length - 1];
    const groupsOfThree = parts.slice(1).every(p => p.length === 3);
    if (parts.length > 2) {
      // 1.250.000: só é milhar se todo grupo tiver 3 dígitos.
      if (!groupsOfThree) return NaN;
      normalized = parts.join("");
    } else if (last.length === 3 && parts[0] !== "0") {
      normalized = parts.join(""); // "1.250" = mil duzentos e cinquenta
    } else {
      normalized = text; // "12.50", "12.5", "0.500"
    }
  } else {
    normalized = text;
  }

  const value = Number(normalized);
  return Number.isFinite(value) && value <= MAX_MONEY ? Math.round(value * 100) / 100 : NaN;
}
