// Rodar: node --experimental-strip-types src/lib/money.test.mjs
import { parseMoney } from "./money.ts";

const cases = [
  ["12.50", 12.5],
  ["12,50", 12.5],
  ["12.5", 12.5],
  ["1.250", 1250],
  ["1.250,00", 1250],
  ["1,250.00", 1250],
  ["1.250.000", 1250000],
  ["R$ 1.250,5", 1250.5],
  ["0.500", 0.5],
  ["0,99", 0.99],
  ["100", 100],
  ["1.25.0", NaN],
  ["abc", NaN],
  ["", NaN],
  ["-5", NaN],
];
let fail = 0;
for (const [input, expected] of cases) {
  const got = parseMoney(input);
  const ok = Number.isNaN(expected) ? Number.isNaN(got) : got === expected;
  if (!ok) fail++;
  console.log(ok ? "ok  " : "FALHA", JSON.stringify(input), "->", got, "(esperado", expected + ")");
}
process.exit(fail ? 1 : 0);
