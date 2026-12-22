import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { getTodayString, toYYYYMMDD } from "@/lib/store";
import { getGlobalStreak } from "@/lib/streak";
import { getFinancialData } from "@/store/financial.store";
import { formatCurrency } from "@/lib/financial";
import {
  generateInsights,
  getBestDayOfWeek,
  getCompletionTrend,
  getHabitAdherence,
  getPriorityDistribution,
} from "@/utils/analytics";
import { useStore } from "@/hooks/useStore";
import { useAuth } from "@/hooks/useAuth";
import { Card, Marginalia, ProgressBar, ProgressRing, Screen, Segmented, Txt } from "@/components/ui";
import { AreaChart, BarChart, DonutChart, Legend } from "@/components/charts";
import { Expandable, SubPanel } from "@/components/Expandable";
import { fonts, resolveColor, useTheme } from "@/theme";

type Period = "week" | "month" | "year";

const MONTH_SHORT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

// Porta de pages/Dashboard.tsx.
export default function DashboardScreen() {
  const theme = useTheme();
  const data = useStore();
  const { isPro } = useAuth();
  const { tasks, habits } = data;
  const today = getTodayString();
  const [heatSel, setHeatSel] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>("week");

  const overdue = tasks.filter(t => !t.completed && t.date < today).length;
  const globalStreak = getGlobalStreak(tasks, habits);

  const countOn = (ds: string) => ({
    tasks: tasks.filter(t => t.completed && t.date === ds).length,
    habits: habits.filter(h => h.completedDates.includes(ds)).length,
  });

  const weeklyData = useMemo(() => {
    const days = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    const now = new Date();
    return days.map((label, index) => {
      const d = new Date(now);
      d.setDate(now.getDate() - now.getDay() + index);
      return { label, full: d.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" }), ...countOn(toYYYYMMDD(d)) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, habits]);

  const monthLine = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 28 }, (_, k) => {
      const d = new Date(now);
      d.setDate(d.getDate() - (27 - k));
      return { label: String(d.getDate()), full: d.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" }), ...countOn(toYYYYMMDD(d)) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, habits]);

  const yearLine = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 12 }, (_, k) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (11 - k), 1);
      const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      return {
        label: `${MONTH_SHORT[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`,
        tasks: tasks.filter(t => t.completed && t.date.startsWith(prefix)).length,
        habits: habits.reduce((s, h) => s + h.completedDates.filter(x => x.startsWith(prefix)).length, 0),
      };
    });
  }, [tasks, habits]);

  // Mapa de calor: 13 semanas (colunas) x 7 dias (linhas), como no GitHub.
  const heatmap = useMemo(() => {
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - 90);
    start.setDate(start.getDate() - start.getDay()); // volta até o domingo
    const weeks: { date: string; count: number; future: boolean }[][] = [];
    const cursor = new Date(start);
    while (cursor <= end || cursor.getDay() !== 0) {
      if (cursor.getDay() === 0) weeks.push([]);
      const ds = toYYYYMMDD(cursor);
      const c = countOn(ds);
      weeks[weeks.length - 1].push({ date: ds, count: c.tasks + c.habits, future: cursor > end });
      cursor.setDate(cursor.getDate() + 1);
    }
    const max = Math.max(1, ...weeks.flat().map(c => c.count));
    return { weeks, max };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, habits]);

  const trend = getCompletionTrend(tasks);
  const bestDays = getBestDayOfWeek(tasks);
  const todayIdx = new Date().getDay();
  const priorities = getPriorityDistribution(tasks);
  const adherence = getHabitAdherence(habits);
  const insights = generateInsights(tasks, habits, globalStreak, weeklyData);

  const finance = getFinancialData();
  const month = new Date().getMonth();
  const year = new Date().getFullYear();
  const monthTx = (finance.transactions || []).filter(t => {
    const d = new Date(`${t.date.slice(0, 10)}T12:00:00`);
    return d.getMonth() === month && d.getFullYear() === year;
  });
  const income = monthTx.filter(t => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = monthTx.filter(t => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  const periodSeries = [
    { key: "tasks", label: "Tarefas", color: theme.primary },
    { key: "habits", label: "Hábitos", color: "#a78bfa" },
  ];
  const downTone = theme.inkMuted;

  return (
    <Screen split={3} title="Desempenho" subtitle="Como você tem ido ao longo do tempo">
      {overdue > 0 ? (
        <Pressable
          onPress={() => router.push("/tasks?filtro=atrasadas")}
          accessibilityRole="button"
          accessibilityLabel={`${overdue} ${overdue === 1 ? "tarefa atrasada" : "tarefas atrasadas"}. Abrir em Tarefas`}
          style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44, padding: 14, borderRadius: 20, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }}
        >
          <Ionicons name="alert-circle-outline" size={22} color={theme.primaryInk} />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">
              {overdue} {overdue === 1 ? "tarefa atrasada" : "tarefas atrasadas"}
            </Txt>
            <Txt variant="caption" muted>
              Toque para ver em Tarefas
            </Txt>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.inkMuted} />
        </Pressable>
      ) : null}

      <Card>
        <Marginalia>Tendência</Marginalia>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <ProgressRing percent={trend.currentRate} size={84} stroke={7} color={trend.direction === "down" ? downTone : theme.success}>
            <Txt style={{ fontFamily: fonts.display, fontSize: 18 }}>{trend.currentRate}%</Txt>
          </ProgressRing>
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="label" muted>
              Últimos 7 dias vs 7 dias anteriores
            </Txt>
            <Txt variant="h3" color={trend.direction === "down" ? theme.ink : theme.primaryInk}>
              {trend.direction === "down" ? "▼" : "▲"} {Math.abs(trend.delta)} pontos ({trend.previousRate}% → {trend.currentRate}%)
            </Txt>
            <Txt variant="caption" muted>
              Comparação da taxa de conclusão entre as duas janelas
            </Txt>
          </View>
        </View>
      </Card>

      <Expandable icon="bulb-outline" title="Análises" subtitle="O que o app percebeu no seu desempenho" defaultOpen>
        {insights.length === 0 ? (
          <Txt muted>Continue registrando suas atividades para receber análises.</Txt>
        ) : (
          insights.map((insight, i) => (
            <View key={i} style={{ gap: 2 }}>
              <Txt variant="h3" color={resolveColor(insight.color, theme)}>
                {insight.title}
              </Txt>
              <Txt variant="label" muted>
                {insight.detail}
              </Txt>
            </View>
          ))
        )}
      </Expandable>

      <Card>
        <Marginalia>Atividade</Marginalia>
        <Segmented
          options={[
            { value: "week", label: "Semana" },
            { value: "month", label: "Mês" },
            { value: "year", label: "Ano" },
          ]}
          value={period}
          onChange={setPeriod}
        />
        {period === "week" ? (
          <BarChart data={weeklyData} tooltipTitle={d => String(d.full)} series={periodSeries} highlightIndex={todayIdx} />
        ) : period === "month" ? (
          <AreaChart data={monthLine} tooltipTitle={d => String(d.full)} series={periodSeries} height={190} />
        ) : (
          <AreaChart data={yearLine} series={periodSeries} height={190} />
        )}
      </Card>

      <Card>
        <Marginalia>Dia da semana</Marginalia>
        <BarChart
          data={bestDays.map(d => ({ label: d.day, completed: d.completed }))}
          series={[{ key: "completed", label: "Concluídas", color: theme.primary }]}
          highlightIndex={todayIdx}
        />
      </Card>

      <Expandable icon="calendar-outline" title="Atividade em 90 dias" subtitle="Cada quadrado é um dia; mais forte = mais coisas feitas">
        <SubPanel label="Dia a dia">
          <View style={{ flexDirection: "row", gap: 3, justifyContent: "center" }}>
            {heatmap.weeks.map((week, wi) => (
              <View key={wi} style={{ gap: 3 }}>
                {week.map(cell => (
                  <Pressable
                    key={cell.date}
                    disabled={cell.future}
                    onPress={() => setHeatSel(prev => (prev === cell.date ? null : cell.date))}
                    accessibilityLabel={`${cell.date}: ${cell.count} atividades`}
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 3,
                      borderWidth: heatSel === cell.date ? 2 : 0,
                      borderColor: theme.accent,
                      backgroundColor: cell.future ? "transparent" : cell.count === 0 ? theme.track : theme.primary,
                      opacity: cell.future ? 0 : cell.count === 0 || heatSel === cell.date ? 1 : 0.3 + 0.7 * (cell.count / heatmap.max),
                    }}
                  />
                ))}
              </View>
            ))}
          </View>
          {heatSel ? (
            (() => {
              const c = countOn(heatSel);
              return (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: theme.raised, borderRadius: 14, padding: 10 }}>
                  <Txt variant="bodyStrong" style={{ flex: 1 }}>
                    {new Date(`${heatSel}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
                  </Txt>
                  <Txt variant="caption" color={theme.primaryInk} style={{ fontFamily: fonts.bodyBold }}>
                    {c.tasks} tarefas
                  </Txt>
                  <Txt variant="caption" color={theme.primaryInk} style={{ fontFamily: fonts.bodyBold }}>
                    {c.habits} hábitos
                  </Txt>
                </View>
              );
            })()
          ) : (
            <Txt variant="caption" muted>
              Toque num quadrado para ver o dia.
            </Txt>
          )}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
            <Txt variant="caption" muted>
              Menos
            </Txt>
            {[0, 0.35, 0.6, 0.8, 1].map(o => (
              <View key={o} style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: o === 0 ? theme.track : theme.primary, opacity: o || 1 }} />
            ))}
            <Txt variant="caption" muted>
              Mais
            </Txt>
          </View>
        </SubPanel>
      </Expandable>

      <Card>
        <Marginalia>Prioridades</Marginalia>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
          <DonutChart
            size={110}
            stroke={16}
            slices={priorities.map(p => ({ value: p.value, color: resolveColor(p.color, theme), label: p.name }))}
            center={String(priorities.reduce((sum, p) => sum + p.value, 0))}
          />
          <View style={{ flex: 1 }}>
            <Legend series={priorities.map(p => ({ label: `${p.name} (${p.value})`, color: resolveColor(p.color, theme) }))} />
          </View>
        </View>
      </Card>

      <Card>
        <Marginalia>Aderência aos hábitos</Marginalia>
        {adherence.length === 0 ? (
          <Txt muted>Nenhum hábito ainda.</Txt>
        ) : (
          adherence.map(h => (
            <View key={h.name} style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Txt variant="label">{h.name}</Txt>
                <Txt variant="mono" color={theme.primaryInk}>
                  {Math.round(h.rate)}% {h.trend === "up" ? "↑" : h.trend === "down" ? "↓" : ""}
                </Txt>
              </View>
              <ProgressBar percent={h.rate} color={theme.accent} />
            </View>
          ))
        )}
      </Card>

      {isPro && (
        <Card>
          <Marginalia>Finanças do mês</Marginalia>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <View>
              <Txt variant="caption" muted>
                Receitas do mês
              </Txt>
              <Txt variant="mono" color={theme.success} style={{ fontSize: 16 }}>
                {formatCurrency(income)}
              </Txt>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Txt variant="caption" muted>
                Despesas do mês
              </Txt>
              <Txt variant="mono" style={{ fontSize: 16 }}>
                {formatCurrency(expense)}
              </Txt>
            </View>
          </View>
        </Card>
      )}
    </Screen>
  );
}
