import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { getExerciseProgressData, getWorkoutProgressData } from "@/store/workouts.store";
import { useStore } from "@/hooks/useStore";
import { fonts, useTheme } from "@/theme";
import { Card, EmptyState, HeroCard, Input, Marginalia, Sheet, Txt } from "./ui";
import { AreaChart, BarChart } from "./charts";
import { Columns } from "./responsive";

const short = (date: string) => new Date(`${date.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const long = (date: string) => new Date(`${date.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
const ALL = "__todos__";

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
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = selected ?? exercises[0] ?? null;
  const showAll = current === ALL;

  const general = getWorkoutProgressData();
  const progress = current && !showAll ? getExerciseProgressData(current) : [];
  const totalVolume = sessions.reduce((s, x) => s + (x.totalVolume || 0), 0);
  const totalSets = sessions.reduce((s, x) => s + x.exercises.reduce((a, e) => a + e.sets.length, 0), 0);

  if (sessions.length === 0) {
    return (
      <Card>
        <EmptyState icon="trending-up-outline" text="Registre treinos na Academia para acompanhar sua evolução." />
      </Card>
    );
  }

  // Série mostrada: um exercício ou a média de todos os treinos.
  const weights = (showAll ? general : progress).map(p => ({ date: p.date, weight: Math.round(p.weight) }));
  const volumes = showAll
    ? [...sessions].sort((a, b) => a.date.localeCompare(b.date)).map(s => ({ date: s.date, volume: Math.round(s.totalVolume || 0) }))
    : progress.map(p => ({ date: p.date, volume: Math.round(p.volume) }));
  const best = weights.reduce((m, p) => Math.max(m, p.weight), 0);
  const first = weights[0];
  const last = weights[weights.length - 1];
  const gain = first && last ? last.weight - first.weight : 0;
  const label = showAll ? "Todos os exercícios" : current;

  // Destaque: o ganho de carga. Com um registro só, mostra o ponto de partida; se a carga caiu, mostra o recorde.
  let big = "";
  let line = "";
  if (weights.length === 0) {
    big = "Sem registros";
    line = "Registre este exercício num treino para ver a evolução.";
  } else if (weights.length === 1) {
    big = `${first.weight} kg`;
    line = `Primeiro registro em ${long(first.date)}. A evolução aparece a partir do segundo treino.`;
  } else if (gain > 0) {
    big = `+${gain} kg`;
    line = `De ${first.weight} para ${last.weight} kg em ${weights.length} treinos, desde ${long(first.date)}.`;
  } else {
    big = `Recorde ${best} kg`;
    line = `Hoje em ${last.weight} kg. Você já levantou ${best} kg em ${weights.length} treinos.`;
  }

  const filtered = exercises.filter(name => name.toLowerCase().includes(query.trim().toLowerCase()));

  const picker = (
    <View style={{ gap: 8 }}>
      <Marginalia>Exercício</Marginalia>
      <Pressable
        onPress={() => setPickerOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Exercício: ${label}. Toque para trocar.`}
        style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface }}
      >
        <Ionicons name="barbell-outline" size={20} color={theme.primaryInk} />
        <Txt variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
          {label}
        </Txt>
        <Ionicons name="chevron-down" size={18} color={theme.inkMuted} />
      </Pressable>
    </View>
  );

  const heroCard = (
    <HeroCard style={{ gap: 6 }}>
      <Txt style={{ fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 0.6, textTransform: "uppercase" }} color={theme.primaryInk}>
        Sua carga em {showAll ? "média" : label}
      </Txt>
      <Txt variant="hero" style={{ fontSize: 36 }} color={theme.ink}>
        {big}
      </Txt>
      <Txt variant="label" muted>
        {line}
      </Txt>
      {gain > 0 ? (
        <Txt variant="caption" muted>
          Recorde: {best} kg
        </Txt>
      ) : null}
    </HeroCard>
  );

  const loadCard = (
    <Card>
      <Txt variant="h3">Carga por treino (kg)</Txt>
      <Txt variant="caption" muted>
        {showAll ? "Média de todos os exercícios em cada treino" : `Média das séries de ${label}`}
      </Txt>
      <AreaChart
        data={weights.map(g => ({ label: short(g.date), weight: g.weight }))}
        series={[{ key: "weight", label: "Carga", color: theme.primary }]}
        format={v => `${v} kg`}
        dots
        autoMin
      />
    </Card>
  );

  const volumeCard = (
    <Card>
      <Txt variant="h3">Volume por treino (kg)</Txt>
      <Txt variant="caption" muted>
        Séries x repetições x carga, somadas em cada treino
      </Txt>
      <BarChart
        data={volumes.map(p => ({ label: short(p.date), volume: p.volume }))}
        series={[{ key: "volume", label: "Volume", color: theme.primary }]}
        format={v => `${v.toLocaleString("pt-BR")} kg`}
        height={150}
      />
    </Card>
  );

  // Os blocos ficam dentro de uma View com espaçamento próprio: este componente é um filho só
  // da tela, então o espaçamento entre os cartões precisa vir daqui.
  return (
    <View style={{ gap: 20 }}>
      {picker}
      {heroCard}
      <Columns ratio={[1, 1]} gap={24}>
        {loadCard}
        {volumeCard}
      </Columns>
      <Card style={{ flexDirection: "row", gap: 8 }}>
        <Total label="treinos" value={String(sessions.length)} />
        <Total label="séries" value={String(totalSets)} />
        <Total label="kg levantados" value={Math.round(totalVolume).toLocaleString("pt-BR")} />
      </Card>

      <Sheet
        visible={pickerOpen}
        onClose={() => {
          setPickerOpen(false);
          setQuery("");
        }}
        title="Escolher exercício"
      >
        {exercises.length > 6 ? <Input placeholder="Buscar exercício" value={query} onChangeText={setQuery} /> : null}
        <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
          {[ALL, ...filtered].map(name => {
            const active = name === current;
            return (
              <Pressable
                key={name}
                onPress={() => {
                  setSelected(name);
                  setPickerOpen(false);
                  setQuery("");
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 4 }}
              >
                <Txt variant={active ? "bodyStrong" : "body"} color={active ? theme.primaryInk : theme.ink} style={{ flex: 1 }}>
                  {name === ALL ? "Todos os exercícios" : name}
                </Txt>
                {active ? <Ionicons name="checkmark" size={20} color={theme.primaryInk} /> : null}
              </Pressable>
            );
          })}
          {filtered.length === 0 ? (
            <Txt variant="caption" muted style={{ paddingVertical: 12 }}>
              Nenhum exercício com esse nome.
            </Txt>
          ) : null}
        </ScrollView>
      </Sheet>
    </View>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Txt variant="h1" style={{ fontSize: 20 }}>
        {value}
      </Txt>
      <Txt variant="caption" muted>
        {label}
      </Txt>
    </View>
  );
}
