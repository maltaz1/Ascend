// Teste do parseMoney: compila o .ts em memória com o typescript do projeto.
import ts from "typescript";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../src/lib/money.ts", import.meta.url), "utf8");
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const { parseMoney } = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
const ok = [["12,50", 12.5], ["12.50", 12.5], ["1.250", 1250], ["1.250,00", 1250], ["R$ 1.250,5", 1250.5], ["1,250.00", 1250], ["0.500", 0.5], ["1.250.000", 1250000], ["1000000000", 1e9]];
const bad = ["1,234", "1,5.0", "1.2,3", "", "abc", "1.2.3", "1,2,3", "1000000001", "99999999999"];
let fail = 0;
for (const [i, v] of ok) if (parseMoney(i) !== v) { fail++; console.log("FALHOU", i, "->", parseMoney(i), "esperado", v); }
for (const i of bad) if (!Number.isNaN(parseMoney(i))) { fail++; console.log("FALHOU (devia ser inválido)", i, "->", parseMoney(i)); }
console.log(fail ? `${fail} falha(s)` : "money: tudo ok");
process.exit(fail ? 1 : 0);
