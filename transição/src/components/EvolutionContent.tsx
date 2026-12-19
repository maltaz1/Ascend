import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { getExerciseProgressData, getWorkoutProgressData } from "@/store/workouts.store";
import { useStore } from "@/hooks/useStore";
import { useTheme } from "@/theme";
import { Card, EmptyState, Marginalia, Metric, Txt } from "./ui";
import { AreaChart, BarChart } from "./charts";
import { Columns, Grid } from "./responsive";

const short = (date: string) => new Date(`${date.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

// Conteúdo de pages/Evolution.tsx (aba Evolução da Academia e tela própria).
export function EvolutionContent() {
  const theme = useTheme();
  const data = useStore();
  const sessions = data.workoutSessions;

  const exercises = useMemo(() => {
    const set = new Set<string>();
    sessions.forEach(s => s.exercises.forEach(e => set.add(e.exerciseName)));
    return [...set].sort();
  }, [sessions]);
  const [selected, setSelected] = useState<string | null>(null);
  const current = selected ?? exercises[0] ?? null;

  const general = getWorkoutProgressData();
  const progress = current ? getExerciseProgressData(current) : [];
  const totalVolume = sessions.reduce((s, x) => s + (x.totalVolume || 0), 0);
  const totalSets = sessions.reduce((s, x) => s + x.exercises.reduce((a, e) => a + e.sets.length, 0), 0);
  const best = progress.reduce((m, p) => Math.max(m, p.weight), 0);

  if (sessions.length === 0) {
    return (
      <Card>
        <EmptyState icon="trending-up-outline" text="Registre treinos na Academia para acompanhar sua evolução." />
      </Card>
    );
  }

  const generalCard = (
    <Card>
      <Marginalia>Carga média geral</Marginalia>
      <AreaChart
        data={general.map(g => ({ label: short(g.date), weight: Math.round(g.weight) }))}
        series={[{ key: "weight", label: "Carga média", color: theme.primary }]}
        format={v => `${v} kg`}
        dots
      />
    </Card>
  );

  const exerciseCard = current ? (
    <Card>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <Txt variant="h3" style={{ flex: 1 }}>
          {current}
        </Txt>
        <Txt variant="mono" color={theme.accent}>
          Recorde {Math.round(best)} kg
        </Txt>
      </View>
      <Txt variant="caption" muted>
        {progress.length} {progress.length === 1 ? "vez" : "vezes"}
      </Txt>
      <AreaChart
        data={progress.map(p => ({ label: short(p.date), weight: Math.round(p.weight) }))}
        series={[{ key: "weight", label: "Carga", color: theme.primary }]}
        format={v => `${v} kg`}
        dots
      />
      <BarChart
        data={progress.map(p => ({ label: short(p.date), volume: Math.round(p.volume) }))}
        series={[{ key: "volume", label: "Volume", color: theme.accent }]}
        format={v => `${v.toLocaleString("pt-BR")} kg`}
        height={150}
      />
    </Card>
  ) : null;

  const picker = (
    <View style={{ gap: 10 }}>
      <Marginalia>Por exercício</Marginalia>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {exercises.map(name => (
          <Pressable
            key={name}
            onPress={() => setSelected(name)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 9,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: name === current ? theme.primaryBorder : theme.border,
              backgroundColor: name === current ? theme.primarySoft : theme.surface,
            }}
          >
            <Txt variant="label" color={name === current ? theme.primary : theme.ink}>
              {name}
            </Txt>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  // Os blocos ficam dentro de uma View com espaçamento próprio: este componente é um filho só
  // da tela, então o espaçamento entre os cartões precisa vir daqui.
  return (
    <View style={{ gap: 20 }}>
      <Grid min={160} gap={12}>
        <Metric label="Treinos" value={String(sessions.length)} caption="realizados" valueColor={theme.primary} />
        <Metric label="Séries" value={String(totalSets)} caption="total" valueColor={theme.accent} />
        <Metric label="Volume" value={`${Math.round(totalVolume).toLocaleString("pt-BR")} kg`} caption="levantados no total" valueColor={theme.success} />
      </Grid>
      <Columns ratio={[1, 1]} gap={24}>
        {generalCard}
        <View style={{ gap: 16 }}>
          {picker}
          {exerciseCard}
        </View>
      </Columns>
    </View>
  );
}
