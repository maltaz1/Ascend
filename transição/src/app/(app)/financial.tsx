import { useLayout } from "@/components/responsive";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { confirm } from "@/lib/confirm";
import { parseMoney } from "@/lib/money";
import Ionicons from "@expo/vector-icons/Ionicons";
import { addTransaction, deleteTransaction } from "@/store/financial.store";
import { formatCurrency } from "@/lib/financial";
import { getTodayString } from "@/lib/store";
import { notifyError, notifySuccess, notifyWarning } from "@/lib/notifications";
import { useStore } from "@/hooks/useStore";
import { ProGate } from "@/components/ProGate";
import { Button, Card, HeroCard, Input, Marginalia, Screen, Segmented, Sheet, Txt } from "@/components/ui";
import { HBar } from "@/components/charts";
import { DateStrip } from "@/components/DateStrip";
import { MonthCalendar } from "@/components/MonthCalendar";
import { resolveColor, useTheme } from "@/theme";
import { useNewParam } from "@/hooks/useNewParam";

// Mesmas categorias de pages/Financial.tsx.
type IconName = keyof typeof Ionicons.glyphMap;
const EXPENSE_CATEGORIES: { name: string; icon: IconName }[] = [
  { name: "Alimentação", icon: "fast-food-outline" },
  { name: "Transporte", icon: "bus-outline" },
  { name: "Moradia", icon: "home-outline" },
  { name: "Lazer & Estilo de Vida", icon: "game-controller-outline" },
  { name: "Saúde & Bem-Estar", icon: "fitness-outline" },
  { name: "Compras & Pessoal", icon: "bag-handle-outline" },
  { name: "Educação", icon: "school-outline" },
  { name: "Outros / Imprevistos", icon: "receipt-outline" },
];
const INCOME_CATEGORIES: { name: string; icon: IconName }[] = [
  { name: "Salário", icon: "cash-outline" },
  { name: "Freelance", icon: "laptop-outline" },
  { name: "Investimentos", icon: "trending-up-outline" },
  { name: "Outros", icon: "apps-outline" },
];
const ICONS: Record<string, IconName> = Object.fromEntries([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map(c => [c.name, c.icon]));
const CHART_COLORS = ["var(--primary)", "#e06a50", "var(--accent)", "#c98a10", "#4a7fc0", "#2f8f83", "#b4472f", "#7a8b84"];
const longDay = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" }).replace(".", "");

export default function FinancialScreen() {
  return (
    <ProGate section="financial">
      <Financial />
    </ProGate>
  );
}

type Tx = { id: string; title: string; amount: number; type: "income" | "expense"; category?: string; date: string };

const sum = (list: Tx[], type: "income" | "expense") => list.filter(t => t.type === type).reduce((s, t) => s + t.amount, 0);
const dateOf = (t: Tx) => new Date(`${t.date.slice(0, 10)}T12:00:00`);

// Porta de pages/Financial.tsx ("O caderno de entrada e saída").
function Financial() {
  const layout = useLayout();
  const theme = useTheme();
  const data = useStore();
  const [selected, setSelected] = useState(getTodayString());
  const [showAdd, setShowAdd] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showAll, setShowAll] = useState(false);
  useNewParam(() => setShowAdd(true));

  const all = data.financial.transactions as Tx[];
  const ref = new Date(`${selected}T12:00:00`);
  const year = ref.getFullYear();
  const month = ref.getMonth();
  const inMonth = (y: number, m: number) => all.filter(t => dateOf(t).getFullYear() === y && dateOf(t).getMonth() === m);
  const current = inMonth(year, month).sort((a, b) => b.date.localeCompare(a.date));
  const prev = new Date(year, month - 1, 1);
  const previous = inMonth(prev.getFullYear(), prev.getMonth());

  const weekStart = new Date(ref);
  weekStart.setDate(ref.getDate() - ref.getDay());
  weekStart.setHours(0, 0, 0, 0);
  // Compara os mesmos dias: da semana (ou do mês) até o dia escolhido, contra o mesmo trecho do período anterior.
  const daysIntoWeek = ref.getDay() + 1;
  const daysIntoMonth = ref.getDate();
  const inRange = (from: Date, days: number) =>
    all.filter(t => {
      const d = dateOf(t);
      const end = new Date(from);
      end.setDate(from.getDate() + days);
      return d >= from && d < end;
    });
  const lastWeekStart = new Date(weekStart);
  lastWeekStart.setDate(weekStart.getDate() - 7);

  const weekExpense = sum(inRange(weekStart, daysIntoWeek), "expense");
  const lastWeekExpense = sum(inRange(lastWeekStart, daysIntoWeek), "expense");
  const monthExpenseToDate = sum(current.filter(t => dateOf(t).getDate() <= daysIntoMonth), "expense");
  const previousToDate = sum(previous.filter(t => dateOf(t).getDate() <= daysIntoMonth), "expense");

  const income = sum(current, "income");
  const expense = sum(current, "expense");

  const totals = new Map<string, number>();
  current
    .filter(t => t.type === "expense")
    .forEach(t => totals.set(t.category || "Outros / Imprevistos", (totals.get(t.category || "Outros / Imprevistos") ?? 0) + t.amount));
  const byCategory = [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, value], i) => ({ name, value, color: resolveColor(CHART_COLORS[i % CHART_COLORS.length], theme) }));
  const topValue = byCategory[0]?.value ?? 1;
  // Lançamentos do mês escolhido; começam em 5 e "Ver todos" abre o resto.
  const recent = showAll ? current : current.slice(0, 5);

  const confirmDelete = (t: Tx) =>
    confirm({
      title: "Remover transação",
      message: `Remover "${t.title}" (${formatCurrency(t.amount)})?`,
      confirmLabel: "Remover",
      danger: true,
      onConfirm: async () => {
        await deleteTransaction(t.id);
        notifySuccess("Transação removida");
      },
    });

  return (
    <Screen split={layout.desktop ? 1 : 2}>
      <HeroCard>
        <View style={{ gap: 12 }}>
          <View style={{ gap: 2 }}>
            <Txt variant="caption" color={theme.inkMuted}>
              Saldo de {ref.toLocaleDateString("pt-BR", { month: "long" })}
            </Txt>
            <Txt style={{ fontSize: 34, fontWeight: "700" }} color={theme.ink} numberOfLines={1} adjustsFontSizeToFit>
              {formatCurrency(income - expense)}
            </Txt>
          </View>
          <Pressable
            onPress={() => setShowCalendar(true)}
            accessibilityLabel={`Escolher dia. Dia atual: ${longDay(selected)}`}
            style={{ alignSelf: "flex-start", minHeight: 44, paddingHorizontal: 12, borderRadius: 14, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: theme.heroBorder }}
          >
            <Ionicons name="calendar-outline" size={18} color={theme.ink} />
            <Txt variant="label" color={theme.ink}>
              {longDay(selected)}
            </Txt>
          </Pressable>
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="caption" color={theme.inkMuted}>
              Entradas
            </Txt>
            <Txt variant="label" color={theme.success} style={{ fontWeight: "700" }} numberOfLines={1} adjustsFontSizeToFit>
              {formatCurrency(income)}
            </Txt>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="caption" color={theme.inkMuted}>
              Gastos
            </Txt>
            <Txt variant="label" color={theme.danger} style={{ fontWeight: "700" }} numberOfLines={1} adjustsFontSizeToFit>
              {formatCurrency(expense)}
            </Txt>
          </View>
        </View>
        <Button label="Registrar transação" icon="add" onPress={() => setShowAdd(true)} />
      </HeroCard>

      <Comparison label={`vs. mês anterior (até o dia ${daysIntoMonth})`} current={monthExpenseToDate} previous={previousToDate} />
      <Comparison label={`vs. semana anterior (${daysIntoWeek} ${daysIntoWeek === 1 ? "dia" : "dias"})`} current={weekExpense} previous={lastWeekExpense} />

      {byCategory.length > 0 ? (
      <Card>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Marginalia index="08">Distribuição</Marginalia>
            <Txt variant="h2">Distribuição por categoria</Txt>
          </View>
        </View>
          <View style={{ gap: 14 }}>
            {byCategory.map(c => (
              <View key={c.name} style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Ionicons name={ICONS[c.name] ?? "receipt-outline"} size={16} color={theme.inkMuted} />
                  <Txt variant="label" color={c.color} style={{ flex: 1 }} numberOfLines={2}>
                    {c.name}
                  </Txt>
                  <Txt variant="mono" color={c.color}>
                    {formatCurrency(c.value)}
                  </Txt>
                </View>
                <View style={{ paddingLeft: 24 }}>
                  <HBar percent={(c.value / topValue) * 100} color={c.color} />
                </View>
              </View>
            ))}
          </View>
      </Card>
      ) : null}

      {recent.length > 0 ? (
      <Card>
        <Marginalia>Lançamentos de {ref.toLocaleDateString("pt-BR", { month: "long" })}</Marginalia>
        {(
          recent.map(t => (
            <View key={t.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
              <View style={{ width: 28, alignItems: "center" }}>
                <Ionicons name={ICONS[t.category ?? ""] ?? (t.type === "income" ? "cash-outline" : "receipt-outline")} size={22} color={theme.inkMuted} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt variant="bodyStrong" numberOfLines={2}>
                  {t.title}
                </Txt>
                <Txt variant="caption" muted numberOfLines={2}>
                  {t.category ?? "Sem categoria"}
                </Txt>
              </View>
              <Txt variant="mono" color={t.type === "income" ? theme.success : theme.danger}>
                {t.type === "income" ? "+" : "-"}
                {formatCurrency(t.amount)}
              </Txt>
              <Txt variant="mono" muted style={{ fontSize: 11, fontWeight: "400" }}>
                {dateOf(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}
              </Txt>
              <Pressable onPress={() => confirmDelete(t)} accessibilityLabel={`Excluir lançamento ${t.title}`} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="trash-outline" size={18} color={theme.inkMuted} />
              </Pressable>
            </View>
          ))
        )}
        {current.length > 5 ? <Button label={showAll ? "Ver menos" : `Ver todos (${current.length})`} variant="ghost" compact onPress={() => setShowAll(v => !v)} /> : null}
      </Card>
      ) : null}

      <Sheet visible={showCalendar} onClose={() => setShowCalendar(false)} title="Escolher dia">
        <MonthCalendar
          value={selected}
          onChange={d => {
            setSelected(d);
            setShowCalendar(false);
          }}
          weekLabels={["D", "S", "T", "Q", "Q", "S", "S"]}
          selectedStyle="filled"
          arrowColor={theme.primaryInk}
          dots={key => (all.some(t => t.type === "expense" && t.date.slice(0, 10) === key) ? [theme.primary] : [])}
        />
      </Sheet>
      <TransactionSheet visible={showAdd} onClose={() => setShowAdd(false)} initialDate={selected} />
    </Screen>
  );
}

// Selo "↑ 100.0% maior" (comparação com o período anterior).
function Comparison({ label, current, previous }: { label: string; current: number; previous: number }) {
  const theme = useTheme();
  const delta = previous > 0 ? ((current - previous) / previous) * 100 : current > 0 ? 100 : 0;
  // Sem gasto no período anterior não há com o que comparar: o cartão some.
  if (previous <= 0) return null;
  const up = delta > 0;
  const color = up ? theme.danger : theme.success;
  return (
    <Card style={{ gap: 10 }}>
      <Marginalia>{label}</Marginalia>
      <View
        style={{
          alignSelf: "flex-start",
          paddingHorizontal: 10,
          paddingVertical: 6,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: `${color}66`,
          backgroundColor: theme.mode === "dark" ? (up ? "#e3f6ee" : "#e3f6ee") : `${color}14`,
        }}
      >
        <Txt variant="mono" color={up ? "#155a44" : "#155a44"} style={{ fontWeight: "500" }}>
          {`${up ? "↑" : delta < 0 ? "↓" : "="} ${Math.abs(delta).toFixed(1).replace(".", ",")}% ${up ? "maior" : delta < 0 ? "menor" : "igual"}`}
        </Txt>
      </View>
      <Txt variant="mono" muted style={{ fontSize: 12, fontWeight: "400" }}>
        anterior: {formatCurrency(previous)}
      </Txt>
    </Card>
  );
}

function TransactionSheet({ visible, onClose, initialDate }: { visible: boolean; onClose: () => void; initialDate: string }) {
  const theme = useTheme();
  const [type, setType] = useState<"income" | "expense">("expense");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0].name);
  const [date, setDate] = useState(initialDate);
  // Ao abrir, a data é o dia escolhido na tela.
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDate(initialDate);
  }
  const [saving, setSaving] = useState(false);

  const categories = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const value = parseMoney(amount);
  const valid = name.trim().length > 0 && amount.trim().length > 0;

  const save = async () => {
    if (!valid) return;
    if (!(value > 0)) {
      notifyWarning("Valor inválido", "Digite um valor numérico maior que zero.");
      return;
    }
    setSaving(true);
    try {
      await addTransaction({ title: name.trim(), amount: value, type, category, date });
      notifySuccess("Transação registrada com sucesso");
      setName("");
      setAmount("");
      setType("expense");
      setCategory(EXPENSE_CATEGORIES[0].name);
      onClose();
    } catch (error) {
      notifyError("Erro ao salvar", error instanceof Error ? error.message : undefined);
    }
    setSaving(false);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Registrar transação">
      <Marginalia>Tipo</Marginalia>
      <Segmented
        options={[
          { value: "expense", label: "Gasto" },
          { value: "income", label: "Ganho" },
        ]}
        value={type}
        onChange={next => {
          setType(next);
          setCategory((next === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES)[0].name);
        }}
      />
      <Input label="Descrição" value={name} onChangeText={setName} placeholder="Ex: Almoço no restaurante" />
      <Input label="Valor" value={amount} onChangeText={setAmount} placeholder="0,00" keyboardType="decimal-pad" />
      {amount.trim() ? (
        <Txt variant="caption" muted>
          {value > 0 ? `Entendi como ${formatCurrency(value)}` : "Não entendi o valor. Use números, vírgula ou ponto nos centavos."}
        </Txt>
      ) : null}
      <Marginalia>Categoria</Marginalia>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {categories.map(c => (
          <Pressable
            key={c.name}
            onPress={() => setCategory(c.name)}
            style={{
              paddingHorizontal: 12,
              minHeight: 44,
              justifyContent: "center",
              borderRadius: 10,
              borderWidth: 1,
              borderColor: category === c.name ? theme.primaryBorder : theme.border,
              backgroundColor: category === c.name ? theme.primarySoft : "transparent",
            }}
          >
            <Txt variant="label" color={category === c.name ? theme.primaryInk : undefined}>
              {c.name}
            </Txt>
          </Pressable>
        ))}
      </View>
      <Marginalia>Data</Marginalia>
      <DateStrip value={date} onChange={setDate} daysBefore={30} daysAfter={30} />
      {!valid ? (
        <Txt variant="caption" muted>
          {!name.trim() && !amount.trim() ? "Informe um valor e uma descrição." : !amount.trim() ? "Informe um valor." : "Informe uma descrição."}
        </Txt>
      ) : null}
      <Button label="Registrar transação" onPress={save} loading={saving} disabled={!valid} />
    </Sheet>
  );
}
