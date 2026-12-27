import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, PanResponder, Platform, Pressable, ScrollView, View } from "react-native";
import type { ReactNode } from "react";
import { confirm } from "@/lib/confirm";
import { loadActiveWorkout, saveActiveWorkout } from "@/lib/activeWorkout";
import { useAuth } from "@/hooks/useAuth";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  addCatalogExercise,
  addWorkout,
  addWorkoutSession,
  deleteCatalogExercise,
  deleteWorkout,
  deleteWorkoutSession,
  getCatalogExercises,
  getGymStats,
  getLastExercisePerformance,
  getWorkoutSessions,
  updateCatalogExercise,
  updateWorkout,
} from "@/store/workouts.store";
import { getTodayString } from "@/lib/store";
import type { Exercise, Workout, WorkoutSet } from "@/store/types";
import { generateId, parseLocalDate } from "@/store/utils";
import { notifyError, notifySuccess } from "@/lib/notifications";
import { useStore } from "@/hooks/useStore";
import { ProGate } from "@/components/ProGate";
import { Button, Card, EmptyState, HeroCard, IconButton, Input, Marginalia, Metric, Screen, Segmented, Sheet, Stamp, Txt } from "@/components/ui";
import { EvolutionContent } from "@/components/EvolutionContent";
import { fonts, useTheme } from "@/theme";

// Mesma ordem do web (0 = Segunda … 6 = Domingo): os dias ficam salvos assim no banco.
const DAYS_OF_WEEK = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const XP_PER_WORKOUT = 25;
const SET_TYPES: { value: WorkoutSet["type"]; label: string }[] = [
  { value: "warmup", label: "Aquecimento" },
  { value: "normal", label: "Normal" },
  { value: "failed", label: "Falhada" },
  { value: "drop", label: "Drop" },
];

function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");
}

const toInt = (value: string, fallback = 0) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? Math.max(0, n) : fallback;
};

export default function AcademyScreen() {
  return (
    <ProGate section="academy">
      <Academy />
    </ProGate>
  );
}

type LiveSet = { weight: string; reps: string; type: WorkoutSet["type"]; done: boolean };
type LiveExercise = { id: string; name: string; repMin: number; sets: LiveSet[] };
type InProgress = { workoutId: string; workoutName: string; exercises: LiveExercise[]; startTime: number };

const numText = (n: number | undefined) => (n && n > 0 ? String(n).replace(".", ",") : "");

// Série nova vem preenchida com a mesma série do último treino (ou a última dele).
// Sem histórico, o peso fica vazio. Só conta no volume quando a pessoa marca como feita.
function blankSet(name: string, repMin: number, index: number): LiveSet {
  const lastSets = getLastExercisePerformance(name)?.sets ?? [];
  const ref = lastSets[Math.min(index, lastSets.length - 1)];
  return {
    weight: numText(ref?.weight),
    reps: ref?.reps ? String(ref.reps) : repMin > 0 ? String(repMin) : "",
    type: "normal",
    done: false,
  };
}

function buildSession(workout: Workout): InProgress {
  return {
    workoutId: workout.id,
    workoutName: workout.name,
    exercises: (workout.exercises || []).map(ex => ({
      id: ex.id,
      name: ex.name,
      repMin: ex.repMin,
      sets: Array.from({ length: ex.series || 0 }, (_, i) => blankSet(ex.name, ex.repMin, i)),
    })),
    startTime: Date.now(),
  };
}

const parseKg = (v: string) => Math.max(0, parseFloat(v.replace(",", ".")) || 0);

// Porta de pages/Academy.tsx: abas Treinos / Exercícios / Evolução.
function Academy() {
  const theme = useTheme();
  const data = useStore();
  const [tab, setTab] = useState<"workouts" | "catalog" | "evolution">("workouts");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showNewWorkout, setShowNewWorkout] = useState(false);
  const [showNewExercise, setShowNewExercise] = useState(false);
  const [showNewCatalog, setShowNewCatalog] = useState(false);
  const [catalogToEdit, setCatalogToEdit] = useState<ReturnType<typeof getCatalogExercises>[number] | null>(null);
  const [exerciseToEdit, setExerciseToEdit] = useState<Exercise | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [historyFilter, setHistoryFilter] = useState<"7" | "30" | "90">("30");
  const { user } = useAuth();
  const userId = user?.id;
  // Retoma o treino salvo no aparelho (trocar de aba desmonta esta tela).
  const [inProgress, setInProgressState] = useState<InProgress | null>(() => loadActiveWorkout<InProgress>(userId));
  const setInProgress = (next: InProgress | null) => {
    setInProgressState(next);
    saveActiveWorkout(userId, next);
  };

  const stats = getGymStats();
  const catalog = getCatalogExercises();
  const [catalogQuery, setCatalogQuery] = useState("");
  const cq = normalizeSearch(catalogQuery.trim());
  const matchesCatalog = (e: { name: string; targetMuscleGroup?: string }) => !cq || normalizeSearch(e.name).includes(cq) || normalizeSearch(e.targetMuscleGroup || "").includes(cq);
  const defaultExercises = catalog.filter(e => e.isBuiltIn && matchesCatalog(e));
  const personalExercises = catalog.filter(e => !e.isBuiltIn && matchesCatalog(e));
  const workouts = data.workouts;
  const selected = selectedId ? workouts.find(w => w.id === selectedId) ?? null : null;

  const filteredSessions = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - parseInt(historyFilter, 10));
    return getWorkoutSessions().filter(s => new Date(s.date) >= cutoff);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, historyFilter]);

  const todayIdx = (new Date().getDay() + 6) % 7; // 0 = Segunda, como nos dias salvos
  const todayWorkout = workouts.find(w => (w.daysOfWeek ?? [w.dayOfWeek]).includes(todayIdx) && (w.exercises?.length || 0) > 0) ?? null;

  const startWorkout = (workout: Workout) => setInProgress(buildSession(workout));

  const confirmDeleteWorkout = (w: Workout) =>
    confirm({
      title: "Excluir ficha",
      message: `Excluir "${w.name}"? O histórico de treinos feitos é mantido.`,
      confirmLabel: "Excluir ficha",
      danger: true,
      onConfirm: () => {
        if (selectedId === w.id) setSelectedId(null);
        void deleteWorkout(w.id);
      },
    });

  const toggleExpand = (id: string) =>
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (inProgress) return <ActiveSession session={inProgress} setSession={setInProgress} />;

  return (
    <Screen>
      <Segmented
        options={[
          { value: "workouts", label: "Treinos" },
          { value: "catalog", label: "Exercícios" },
          { value: "evolution", label: "Evolução" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "evolution" ? (
        <EvolutionContent />
      ) : tab === "catalog" ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <Txt variant="h2" style={{ flex: 1 }}>
              Catálogo de Exercícios
            </Txt>
            <Button label="Novo Exercício" icon="add" compact onPress={() => setShowNewCatalog(true)} />
          </View>
          <Card style={{ borderLeftWidth: 3, borderLeftColor: theme.primary }}>
            <Txt variant="caption" muted style={{ lineHeight: 18 }}>
              Os exercícios mais comuns já estão disponíveis. Crie um novo exercício apenas quando ele não estiver na lista padrão.
            </Txt>
          </Card>

          <Input icon="search" placeholder="Buscar por nome ou grupo muscular" accessibilityLabel="Buscar exercício" value={catalogQuery} onChangeText={setCatalogQuery} />
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 0 }}>
            <Txt variant="h3">Meus exercícios</Txt>
            <Txt variant="caption" muted>
              {personalExercises.length} {personalExercises.length === 1 ? "exercício" : "exercícios"}
            </Txt>
          </View>
          {personalExercises.length === 0 ? (
            <Card>
              <Txt variant="caption" muted style={{ textAlign: "center" }}>
                Seus exercícios personalizados aparecerão aqui.
              </Txt>
            </Card>
          ) : (
            <Card padded={false} style={{ gap: 0 }}>
              {personalExercises.map((ex, i) => (
                <View key={ex.id} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: theme.border }}>
                  <View style={{ flex: 1 }}>
                    <Txt variant="bodyStrong">{ex.name}</Txt>
                    {ex.targetMuscleGroup ? (
                      <Txt variant="caption" muted>
                        {ex.targetMuscleGroup}
                      </Txt>
                    ) : null}
                  </View>
                  <Pressable onPress={() => setCatalogToEdit(ex)} hitSlop={8} accessibilityLabel={`Editar ${ex.name}`} style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name="create-outline" size={18} color={theme.inkMuted} />
                  </Pressable>
                  <Pressable onPress={() =>
                      confirm({
                        title: "Excluir exercício",
                        message: `Excluir "${ex.name}" do seu catálogo? Fichas e treinos antigos continuam como estão.`,
                        confirmLabel: "Excluir exercício",
                        danger: true,
                        onConfirm: () => void deleteCatalogExercise(ex.id),
                      })
                    }
                    hitSlop={8}
                    accessibilityLabel={`Excluir ${ex.name}`}
                    style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
                  >
                    <Ionicons name="trash-outline" size={18} color={theme.danger} />
                  </Pressable>
                </View>
              ))}
            </Card>
          )}
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 8 }}>
            <Txt variant="h3">Exercícios padrão</Txt>
            <Txt variant="caption" muted>
              {defaultExercises.length} exercícios
            </Txt>
          </View>
          <Card padded={false} style={{ gap: 0 }}>
            {defaultExercises.map((ex, i) => (
              <View key={ex.id} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: theme.border }}>
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong">{ex.name}</Txt>
                  {ex.targetMuscleGroup ? (
                    <Txt variant="caption" muted>
                      {ex.targetMuscleGroup}
                    </Txt>
                  ) : null}
                </View>
                <Stamp label="PADRÃO" tone="violet" />
              </View>
            ))}
          </Card>

        </>
      ) : (
        <>
          {todayWorkout ? (
            <HeroCard>
              <Txt variant="caption" color={theme.inkMuted}>
                Treino de hoje
              </Txt>
              <Txt variant="h2" color={theme.ink}>
                {todayWorkout.name}
              </Txt>
              <Txt variant="caption" color={theme.inkMuted}>
                {todayWorkout.exercises?.length || 0} {(todayWorkout.exercises?.length || 0) === 1 ? "exercício" : "exercícios"}
              </Txt>
              <Button label="Iniciar treino" icon="play" onPress={() => startWorkout(todayWorkout)} />
            </HeroCard>
          ) : null}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Metric label="" value={String(stats.totalWorkouts)} caption="Treinos" valueColor={theme.primaryInk} center />
            <Metric label="" value={String(stats.totalWorkoutPlans)} caption="Fichas" valueColor={theme.primaryInk} center />
            <Metric label="" value={String(stats.totalExercises)} caption="Exercícios" valueColor={theme.cyan} center />
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
            <Txt variant="h1" style={{ fontSize: 20 }}>
              Fichas de Treino
            </Txt>
            <Button label="Nova Ficha" icon="add" compact onPress={() => setShowNewWorkout(true)} />
          </View>

          {workouts.length === 0 ? (
            <Card>
              <EmptyState icon="barbell-outline" text="Nenhuma ficha de treino criada" />
            </Card>
          ) : (
            workouts.map(w => (
              <Card key={w.id} onPress={() => setSelectedId(w.id)} tone={selectedId === w.id ? "violet" : undefined}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Txt variant="h3" style={{ fontSize: 15 }}>
                      {w.name}
                    </Txt>
                    <Txt variant="caption" muted>
                      {(w.daysOfWeek ?? [w.dayOfWeek]).map(d => DAYS_OF_WEEK[d]?.substring(0, 3)).join(", ")} • {w.exercises?.length || 0} {(w.exercises?.length || 0) === 1 ? "exercício" : "exercícios"}
                    </Txt>
                  </View>
                  <Button label="Iniciar" icon="play-outline" variant="orange" compact onPress={() => startWorkout(w)} />
                </View>
              </Card>
            ))
          )}

          {selected ? (
            <WorkoutDetails
              key={`${selected.id}:${selected.name}`}
              workout={selected}
              expanded={expanded}
              onToggleExpand={toggleExpand}
              onDelete={() => confirmDeleteWorkout(selected)}
              onEditExercise={ex => setExerciseToEdit({ ...ex })}
              onAddExercise={() => setShowNewExercise(true)}
            />
          ) : (
            <Card>
              <Txt muted style={{ textAlign: "center", paddingVertical: 18 }}>
                Selecione uma ficha para ver detalhes
              </Txt>
            </Card>
          )}

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}>
            <Txt variant="h1" style={{ fontSize: 20 }}>
              Histórico
            </Txt>
          </View>
          <Segmented
            kind="stamp"
            options={[
              { value: "7", label: "Últimos 7 dias" },
              { value: "30", label: "Últimos 30 dias" },
              { value: "90", label: "Últimos 90 dias" },
            ]}
            value={historyFilter}
            onChange={setHistoryFilter}
          />
          {filteredSessions.length === 0 ? (
            <Card>
              <EmptyState icon="calendar-outline" text="Nenhum treino registrado" />
            </Card>
          ) : (
            filteredSessions.map(session => (
              <Card key={session.id}>
                <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
                  <View style={{ flex: 1 }}>
                    <Txt variant="bodyStrong">{session.workoutName}</Txt>
                    <Txt variant="caption" muted>
                      {parseLocalDate(session.date).toLocaleDateString("pt-BR")} • {session.durationMinutes} min
                    </Txt>
                  </View>
                  <Pressable
                    onPress={() =>
                      confirm({
                        title: "Excluir treino do histórico",
                        message: `"${session.workoutName}" de ${parseLocalDate(session.date).toLocaleDateString("pt-BR")} será removido e a Evolução deixa de contá-lo.`,
                        confirmLabel: "Excluir treino",
                        danger: true,
                        onConfirm: () => void deleteWorkoutSession(session.id),
                      })
                    }
                    hitSlop={8}
                    accessibilityLabel="Excluir treino do histórico"
                    style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", marginTop: -10, marginRight: -10 }}
                  >
                    <Ionicons name="trash-outline" size={18} color={theme.danger} />
                  </Pressable>
                </View>
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <SessionStat label="Volume Total" value={`${(session.totalVolume || 0).toFixed(0)} kg`} color={theme.primaryInk} />
                  <SessionStat label="Exercícios" value={String(session.exercises.length)} color={theme.primaryInk} />
                  <SessionStat label="Séries" value={String(session.exercises.reduce((sum, ex) => sum + ex.sets.length, 0))} color={theme.cyan} />
                </View>
              </Card>
            ))
          )}
        </>
      )}

      <NewWorkoutSheet visible={showNewWorkout} onClose={() => setShowNewWorkout(false)} onCreated={id => setSelectedId(id)} />
      <NewExerciseSheet visible={showNewExercise} onClose={() => setShowNewExercise(false)} workout={selected} />
      <EditExerciseSheet exercise={exerciseToEdit} onChange={setExerciseToEdit} workout={selected} />
      <NewCatalogSheet visible={showNewCatalog} onClose={() => setShowNewCatalog(false)} />
      <EditCatalogSheet exercise={catalogToEdit} onClose={() => setCatalogToEdit(null)} />
    </Screen>
  );
}

function SessionStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Txt variant="caption" muted>
        {label}
      </Txt>
      <Txt variant="bodyStrong" color={color}>
        {value}
      </Txt>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Detalhes da ficha: nome, dias, exercícios (expandir, editar, excluir)
// ---------------------------------------------------------------------------

function WorkoutDetails({
  workout,
  expanded,
  onToggleExpand,
  onDelete,
  onEditExercise,
  onAddExercise,
}: {
  workout: Workout;
  expanded: Set<string>;
  onToggleExpand: (id: string) => void;
  onDelete: () => void;
  onEditExercise: (exercise: Exercise) => void;
  onAddExercise: () => void;
}) {
  const theme = useTheme();
  const catalog = getCatalogExercises();
  const [name, setName] = useState(workout.name);
  const days = workout.daysOfWeek || [workout.dayOfWeek];

  const commitName = () => {
    if (name.trim() && name !== workout.name) void updateWorkout(workout.id, { name });
  };

  const toggleDay = (idx: number) => {
    const next = days.includes(idx) ? days.filter(d => d !== idx) : [...days, idx].sort();
    void updateWorkout(workout.id, { daysOfWeek: next, dayOfWeek: next[0] || 0 });
  };

  const deleteExercise = (ex: Exercise) =>
    confirm({
      title: "Remover exercício",
      message: `Remover "${ex.name}" desta ficha?`,
      confirmLabel: "Remover",
      danger: true,
      onConfirm: () => void updateWorkout(workout.id, { exercises: (workout.exercises || []).filter(e => e.id !== ex.id) }),
    });

  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Txt variant="h3" style={{ flex: 1 }}>
          Detalhes
        </Txt>
        <Pressable onPress={onDelete} hitSlop={8} accessibilityLabel="Excluir ficha" style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="trash-outline" size={18} color={theme.danger} />
        </Pressable>
      </View>
      <Input label="Nome da Ficha" value={name} onChangeText={setName} onBlur={commitName} onSubmitEditing={commitName} />
      <Marginalia>Dias da Semana</Marginalia>
      <DayPicker value={days} onToggle={toggleDay} />

      <Txt variant="bodyStrong">Exercícios ({workout.exercises?.length || 0})</Txt>
      <ReorderList
        items={workout.exercises || []}
        onReorder={next => void updateWorkout(workout.id, { exercises: next })}
        renderItem={(ex, handle) => {
          const muscle = ex.catalogExerciseId ? catalog.find(c => c.id === ex.catalogExerciseId)?.targetMuscleGroup : undefined;
          const open = expanded.has(ex.id);
          return (
            <View style={{ backgroundColor: theme.raised, borderRadius: 10, overflow: "hidden" }}>
              <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 4 }}>
              {handle}
              <Pressable onPress={() => onToggleExpand(ex.id)} style={{ flex: 1, flexDirection: "row", alignItems: "center", padding: 12, paddingLeft: 4, gap: 8 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <Txt variant="bodyStrong">{ex.name}</Txt>
                    {muscle ? <Stamp label={muscle} tone="violet" /> : null}
                  </View>
                  <Txt variant="caption" muted>
                    {ex.series}x {ex.repMin}-{ex.repMax}
                  </Txt>
                </View>
                <Pressable onPress={() => onEditExercise(ex)} hitSlop={6} accessibilityLabel={`Editar ${ex.name}`} style={{ minWidth: 40, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="create-outline" size={18} color={theme.inkMuted} />
                </Pressable>
                <Pressable onPress={() => deleteExercise(ex)} hitSlop={6} accessibilityLabel={`Remover ${ex.name}`} style={{ minWidth: 40, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="trash-outline" size={18} color={theme.danger} />
                </Pressable>
              </Pressable>
              </View>
              {open ? (
                <View style={{ flexDirection: "row", gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: theme.border }}>
                  <SessionStat label="Séries" value={String(ex.series)} color={theme.ink} />
                  <SessionStat label="Reps" value={`${ex.repMin}-${ex.repMax}`} color={theme.ink} />
                  <SessionStat label="Descanso" value={`${ex.restSeconds}s`} color={theme.ink} />
                </View>
              ) : null}
            </View>
          );
        }}
      />
      <Button label="Adicionar Exercício" variant="ghost" icon="add" compact onPress={onAddExercise} />
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Lista reordenável por arraste (PanResponder, sem libs): alça em cada linha
// ---------------------------------------------------------------------------

const ROW_GAP = 8;

function ReorderList({ items, renderItem, onReorder }: { items: Exercise[]; renderItem: (item: Exercise, handle: ReactNode) => ReactNode; onReorder: (next: Exercise[]) => void }) {
  const heights = useRef<Record<string, number>>({});
  const [drag, setDrag] = useState<{ id: string; from: number; to: number } | null>(null);
  const dy = useRef(new Animated.Value(0)).current;
  const state = useRef({ items, onReorder, drag });
  state.current = { items, onReorder, drag };
  const live = useRef<{ id: string; from: number; to: number } | null>(null);

  const h = (id: string) => (heights.current[id] ?? 56) + ROW_GAP;

  const start = (id: string) => {
    const from = state.current.items.findIndex(i => i.id === id);
    if (from < 0) return;
    live.current = { id, from, to: from };
    dy.setValue(0);
    setDrag(live.current);
  };
  const move = (delta: number) => {
    const d = live.current;
    if (!d) return;
    const list = state.current.items;
    dy.setValue(delta);
    let top = 0;
    for (let i = 0; i < d.from; i++) top += h(list[i].id);
    const center = top + delta + h(d.id) / 2;
    let acc = 0;
    let to = list.length - 1;
    for (let i = 0; i < list.length; i++) {
      acc += h(list[i].id);
      if (center < acc) {
        to = i;
        break;
      }
    }
    if (to !== d.to) {
      live.current = { ...d, to };
      setDrag(live.current);
    }
  };
  const end = (commit: boolean) => {
    const d = live.current;
    live.current = null;
    setDrag(null);
    dy.setValue(0);
    if (!d || !commit || d.from === d.to) return;
    const next = [...state.current.items];
    const [moved] = next.splice(d.from, 1);
    next.splice(d.to, 0, moved);
    state.current.onReorder(next);
  };
  const step = (id: string, dir: -1 | 1) => {
    const list = state.current.items;
    const from = list.findIndex(i => i.id === id);
    const to = from + dir;
    if (from < 0 || to < 0 || to >= list.length) return;
    const next = [...list];
    [next[from], next[to]] = [next[to], next[from]];
    state.current.onReorder(next);
  };
  const ctx = useRef({ start, move, end, step });
  ctx.current = { start, move, end, step };

  return (
    <View>
      {items.map((item, index) => {
        let shift = 0;
        if (drag && drag.id !== item.id) {
          const own = h(drag.id);
          if (drag.from < drag.to && index > drag.from && index <= drag.to) shift = -own;
          if (drag.from > drag.to && index >= drag.to && index < drag.from) shift = own;
        }
        const dragging = drag?.id === item.id;
        return (
          <Animated.View
            key={item.id}
            onLayout={e => {
              heights.current[item.id] = e.nativeEvent.layout.height;
            }}
            style={{
              marginBottom: ROW_GAP,
              zIndex: dragging ? 10 : 0,
              elevation: dragging ? 6 : 0,
              opacity: dragging ? 0.95 : 1,
              transform: [{ translateY: dragging ? dy : shift }],
              ...(dragging ? { shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } } : null),
            }}
          >
            {renderItem(item, <DragHandle name={item.name} id={item.id} ctx={ctx} index={index} count={items.length} />)}
          </Animated.View>
        );
      })}
    </View>
  );
}

function DragHandle({ name, id, ctx, index, count }: { name: string; id: string; ctx: { current: { start: (id: string) => void; move: (d: number) => void; end: (commit: boolean) => void; step: (id: string, dir: -1 | 1) => void } }; index: number; count: number }) {
  const theme = useTheme();
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => ctx.current.start(id),
      onPanResponderMove: (_e, g) => ctx.current.move(g.dy),
      onPanResponderRelease: () => ctx.current.end(true),
      onPanResponderTerminate: () => ctx.current.end(false),
    }),
  ).current;
  const webStyle = Platform.OS === "web" ? ({ touchAction: "none", cursor: "grab", userSelect: "none" } as object) : null;
  const webKeys =
    Platform.OS === "web"
      ? ({
          tabIndex: 0,
          onKeyDown: (e: { key: string; preventDefault: () => void }) => {
            if (e.key === "ArrowUp") (e.preventDefault(), ctx.current.step(id, -1));
            if (e.key === "ArrowDown") (e.preventDefault(), ctx.current.step(id, 1));
          },
        } as object)
      : null;
  return (
    <View
      {...responder.panHandlers}
      {...webKeys}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`Reordenar ${name}`}
      accessibilityHint={`Posição ${index + 1} de ${count}`}
      accessibilityActions={[
        { name: "decrement", label: "Mover para cima" },
        { name: "increment", label: "Mover para baixo" },
      ]}
      onAccessibilityAction={e => {
        if (e.nativeEvent.actionName === "decrement") ctx.current.step(id, -1);
        if (e.nativeEvent.actionName === "increment") ctx.current.step(id, 1);
      }}
      style={[{ paddingHorizontal: 8, paddingVertical: 8, alignSelf: "stretch", justifyContent: "center" }, webStyle]}
    >
      <Ionicons name="reorder-two" size={20} color={theme.inkMuted} />
    </View>
  );
}

function DayPicker({ value, onToggle }: { value: number[]; onToggle: (idx: number) => void }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {DAYS_OF_WEEK.map((day, idx) => {
        const on = value.includes(idx);
        return (
          <Pressable
            key={day}
            onPress={() => onToggle(idx)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 7,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: on ? theme.primary : theme.border,
              backgroundColor: on ? theme.primarySoft : "transparent",
            }}
          >
            <Txt style={{ fontFamily: fonts.bodySemi, fontSize: 12 }} color={on ? theme.primaryInk : theme.inkMuted}>
              {day.substring(0, 3)}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Treino em andamento (modal "Treino em Progresso" do web)
// ---------------------------------------------------------------------------

function ActiveSession({ session, setSession }: { session: InProgress; setSession: (s: InProgress | null) => void }) {
  const theme = useTheme();
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const minutes = Math.max(0, Math.round((now - session.startTime) / 60000));
  const [swapIdx, setSwapIdx] = useState<number | null>(null);

  const totalSets = session.exercises.reduce((n, ex) => n + ex.sets.length, 0);
  const doneSets = session.exercises.reduce((n, ex) => n + ex.sets.filter(s => s.done).length, 0);

  const updateExercise = (exIdx: number, sets: LiveSet[]) =>
    setSession({ ...session, exercises: session.exercises.map((ex, i) => (i === exIdx ? { ...ex, sets } : ex)) });
  const patchSet = (exIdx: number, setIdx: number, patch: Partial<LiveSet>) =>
    updateExercise(exIdx, session.exercises[exIdx].sets.map((s, i) => (i === setIdx ? { ...s, ...patch } : s)));

  const finish = async () => {
    if (doneSets === 0) {
      notifyError("Nenhuma série marcada", "Marque as séries que você fez antes de finalizar.");
      return;
    }
    let totalVolume = 0;
    const exercises = session.exercises
      .map(ex => {
        // Só entra no treino salvo a série marcada como feita.
        const sets: WorkoutSet[] = ex.sets.filter(s => s.done).map(s => ({ weight: parseKg(s.weight), reps: toInt(s.reps), type: s.type }));
        const volume = sets.reduce((sum, s) => sum + s.weight * s.reps, 0);
        totalVolume += volume;
        return { exerciseName: ex.name, sets, totalVolume: volume };
      })
      .filter(ex => ex.sets.length > 0);
    setSaving(true);
    let saved = null;
    try {
      saved = await addWorkoutSession({
        workoutId: session.workoutId,
        workoutName: session.workoutName,
        date: getTodayString(),
        durationMinutes: Math.max(Math.round((Date.now() - session.startTime) / 60000), 1),
        exercises,
        totalVolume,
      });
    } catch {
      saved = null;
    }
    setSaving(false);
    if (!saved) {
      // Mantém o treino em andamento (e o salvo no aparelho); sem XP.
      notifyError("Treino não salvo. Tente de novo.");
      return;
    }
    notifySuccess(`Treino concluído! +${XP_PER_WORKOUT} XP`);
    setSession(null);
  };

  const close = () =>
    confirm({
      title: "Sair do treino",
      message: "O progresso desta sessão será perdido.",
      confirmLabel: "Sair sem salvar",
      cancelLabel: "Continuar treinando",
      danger: true,
      onConfirm: () => setSession(null),
    });

  const cycleType = (exIdx: number, setIdx: number, type: WorkoutSet["type"]) => {
    const i = SET_TYPES.findIndex(t => t.value === type);
    patchSet(exIdx, setIdx, { type: SET_TYPES[(i + 1) % SET_TYPES.length].value });
  };

  return (
    <Screen title={session.workoutName} subtitle={`EM TREINO · ${minutes} min · ${doneSets}/${totalSets} séries`} right={<IconButton icon="close" label="Sair do treino" onPress={close} />}>
      {session.exercises.map((exercise, exIdx) => {
        const last = getLastExercisePerformance(exercise.name);
        const lastSets = last?.sets ?? [];
        // Volume só das séries marcadas como feitas.
        const volume = exercise.sets.reduce((sum, s) => (s.done ? sum + parseKg(s.weight) * toInt(s.reps) : sum), 0);
        const done = exercise.sets.filter(s => s.done).length;
        return (
          <Card key={exercise.id}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant="h3">{exercise.name}</Txt>
                <Txt variant="caption" muted>
                  Volume: <Txt variant="caption" color={theme.primaryInk} style={{ fontFamily: fonts.bodyBold }}>{volume.toFixed(0)}kg</Txt>
                  {"   "}Feitas: <Txt variant="caption" color={theme.primaryInk} style={{ fontFamily: fonts.bodyBold }}>{done}/{exercise.sets.length}</Txt>
                </Txt>
              </View>
              <Pressable
                onPress={() => setSwapIdx(exIdx)}
                accessibilityLabel={`Trocar ${exercise.name}`}
                style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: theme.border }}
              >
                <Ionicons name="swap-horizontal" size={15} color={theme.inkMuted} />
                <Txt variant="label" color={theme.inkMuted}>
                  Trocar
                </Txt>
              </Pressable>
            </View>

            {lastSets.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Txt variant="caption" muted>
                    Último treino
                  </Txt>
                  {lastSets.map((s, i) => (
                    <View key={i} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: theme.raised }}>
                      <Txt variant="caption" style={{ fontFamily: fonts.bodySemi }}>
                        {s.weight}kg × {s.reps}
                      </Txt>
                    </View>
                  ))}
                </View>
              </ScrollView>
            ) : null}

            {exercise.sets.map((set, setIdx) => {
              const typeLabel = SET_TYPES.find(t => t.value === set.type)?.label ?? "Normal";
              return (
                <View
                  key={setIdx}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingVertical: 4,
                    paddingHorizontal: 6,
                    borderRadius: 14,
                    backgroundColor: set.done ? theme.primarySoft : theme.raised,
                  }}
                >
                  <Pressable
                    onPress={() => cycleType(exIdx, setIdx, set.type)}
                    accessibilityLabel={`Série ${setIdx + 1}, tipo ${typeLabel}. Toque para mudar o tipo`}
                    style={{ width: 40, minHeight: 44, borderRadius: 10, alignItems: "center", justifyContent: "center" }}
                  >
                    <Txt style={{ fontFamily: fonts.bodyBold }} color={theme.primaryInk}>
                      {setIdx + 1}
                    </Txt>
                    {set.type !== "normal" ? (
                      <Txt variant="caption" muted style={{ fontSize: 10 }}>
                        {typeLabel.slice(0, 4)}
                      </Txt>
                    ) : null}
                  </Pressable>
                  <View style={{ flex: 1 }}>
                    <Input
                      accessibilityLabel={`Peso em quilos, série ${setIdx + 1}`}
                      placeholder="kg"
                      value={set.weight}
                      keyboardType="decimal-pad"
                      onChangeText={weight => patchSet(exIdx, setIdx, { weight: weight.replace(/[^\d.,]/g, "") })}
                    />
                  </View>
                  <Txt muted>×</Txt>
                  <View style={{ flex: 1 }}>
                    <Input
                      accessibilityLabel={`Repetições, série ${setIdx + 1}`}
                      placeholder="reps"
                      value={set.reps}
                      keyboardType="number-pad"
                      onChangeText={reps => patchSet(exIdx, setIdx, { reps: reps.replace(/\D/g, "") })}
                    />
                  </View>
                  <Pressable
                    onPress={() => patchSet(exIdx, setIdx, { done: !set.done })}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: set.done }}
                    accessibilityLabel={`Série ${setIdx + 1} feita`}
                    style={{ width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: set.done ? theme.primarySolid : "transparent", borderWidth: 1.5, borderColor: set.done ? theme.primarySolid : theme.border }}
                  >
                    <Ionicons name="checkmark" size={20} color={set.done ? "#fff" : theme.inkMuted} />
                  </Pressable>
                  <Pressable
                    onPress={() => updateExercise(exIdx, exercise.sets.filter((_, i) => i !== setIdx))}
                    accessibilityLabel={`Remover série ${setIdx + 1}`}
                    style={{ width: 36, height: 44, alignItems: "center", justifyContent: "center" }}
                  >
                    <Ionicons name="close" size={16} color={theme.inkMuted} />
                  </Pressable>
                </View>
              );
            })}
            <Button
              label="+ Adicionar Série"
              variant="ghost"
              compact
              onPress={() => {
                const prev = exercise.sets[exercise.sets.length - 1];
                const next: LiveSet = prev ? { weight: prev.weight, reps: prev.reps, type: "normal", done: false } : blankSet(exercise.name, exercise.repMin, 0);
                updateExercise(exIdx, [...exercise.sets, next]);
              }}
            />
          </Card>
        );
      })}
      <Button label={`Finalizar Treino (${doneSets} ${doneSets === 1 ? "série" : "séries"} · +${XP_PER_WORKOUT} XP)`} icon="checkmark-done" onPress={finish} loading={saving} />
      <SwapExerciseSheet
        exercise={swapIdx !== null ? session.exercises[swapIdx] ?? null : null}
        onClose={() => setSwapIdx(null)}
        onSwap={name => swapIdx !== null && setSession({ ...session, exercises: session.exercises.map((ex, i) => (i === swapIdx ? { ...ex, name } : ex)) })}
      />
    </Screen>
  );
}

// ---------------------------------------------------------------------------
// Folhas: nova ficha, novo exercício na ficha, editar exercício, catálogo
// ---------------------------------------------------------------------------

function NewWorkoutSheet({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState("");
  const [days, setDays] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim()) return;
    setSaving(true);
    const created = await addWorkout({ name, dayOfWeek: days[0] || 0, daysOfWeek: days.length > 0 ? days : [0], exercises: [] });
    setSaving(false);
    if (!created) {
      notifyError("Erro ao criar ficha");
      return;
    }
    onCreated(created.id);
    setName("");
    setDays([]);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Nova Ficha de Treino">
      <Input label="Nome da Ficha" value={name} onChangeText={setName} placeholder="Ex: Peito + Ombro + Tríceps" />
      <Marginalia>Dias da Semana</Marginalia>
      <DayPicker value={days} onToggle={idx => setDays(prev => (prev.includes(idx) ? prev.filter(d => d !== idx) : [...prev, idx].sort()))} />
      <Button label="Criar Ficha" onPress={save} loading={saving} disabled={!name.trim()} />
    </Sheet>
  );
}

function NumberFields({
  values,
  onChange,
}: {
  values: { series: number; repMin: number; repMax: number; restSeconds: number };
  onChange: (patch: Partial<{ series: number; repMin: number; repMax: number; restSeconds: number }>) => void;
}) {
  const field = (label: string, key: "series" | "repMin" | "repMax" | "restSeconds") => (
    <View style={{ flex: 1 }}>
      <Input label={label} keyboardType="number-pad" value={String(values[key] || "")} onChangeText={t => onChange({ [key]: toInt(t) })} />
    </View>
  );
  return (
    <>
      <View style={{ flexDirection: "row", gap: 12 }}>
        {field("Séries", "series")}
        {field("Reps Mín", "repMin")}
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        {field("Reps Máx", "repMax")}
        {field("Descanso (s)", "restSeconds")}
      </View>
    </>
  );
}

const EMPTY_EXERCISE = { series: 3, repMin: 8, repMax: 12, restSeconds: 60 };

type CatalogItem = ReturnType<typeof getCatalogExercises>[number];

// Banco de exercícios: busca + lista agrupada + "+ Criar Novo". Usado ao adicionar e ao editar.
function ExercisePicker({
  selectedLabel,
  onSelect,
  onClear,
}: {
  selectedLabel: string | null; // texto do exercício escolhido (null = mostra a busca)
  onSelect: (exercise: CatalogItem) => void;
  onClear: () => void;
}) {
  const theme = useTheme();
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newMuscle, setNewMuscle] = useState("");

  const catalog = getCatalogExercises();
  const q = normalizeSearch(search.trim());
  const filtered = catalog.filter(ex => !q || normalizeSearch(ex.name).includes(q) || normalizeSearch(ex.targetMuscleGroup || "").includes(q));
  const groups = [
    { label: "Exercícios padrão", items: filtered.filter(e => e.isBuiltIn) },
    { label: "Meus exercícios", items: filtered.filter(e => !e.isBuiltIn) },
  ].filter(g => g.items.length > 0);

  const createCatalog = async () => {
    if (!newName.trim()) return;
    const created = await addCatalogExercise({ name: newName, targetMuscleGroup: newMuscle });
    if (created) {
      setSearch("");
      onSelect(created);
    }
    setNewName("");
    setNewMuscle("");
    setCreating(false);
  };

  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Marginalia>Exercício do Catálogo</Marginalia>
        <Pressable onPress={() => setCreating(v => !v)}>
          <Stamp label="+ Criar Novo" tone="violet" />
        </Pressable>
      </View>

      {creating ? (
        <Card style={{ gap: 10 }}>
          <Input label="Nome do Exercício" placeholder="Ex: Supino Reto" value={newName} onChangeText={setNewName} />
          <Input label="Grupo Muscular" placeholder="Ex: Peito" value={newMuscle} onChangeText={setNewMuscle} />
          <Button label="Adicionar ao Catálogo" compact onPress={createCatalog} disabled={!newName.trim()} />
        </Card>
      ) : null}

      {selectedLabel ? (
        <Pressable
          onPress={onClear}
          accessibilityLabel={`Trocar exercício (${selectedLabel})`}
          style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.primary, backgroundColor: theme.primarySoft }}
        >
          <Ionicons name="checkmark-circle" size={18} color={theme.primary} />
          <Txt variant="bodyStrong" style={{ flex: 1 }}>
            {selectedLabel}
          </Txt>
          <Ionicons name="close" size={16} color={theme.inkMuted} />
        </Pressable>
      ) : (
        <>
          <Input icon="search" placeholder="Pesquisar por nome ou grupo muscular..." accessibilityLabel="Pesquisar exercício" value={search} onChangeText={setSearch} />
          <View style={{ maxHeight: 260, borderWidth: 1, borderColor: theme.border, borderRadius: 12, overflow: "hidden" }}>
            <ScrollView nestedScrollEnabled>
              {groups.length === 0 ? (
                <Txt variant="caption" muted style={{ padding: 12 }}>
                  Nenhum exercício encontrado
                </Txt>
              ) : (
                groups.map(g => (
                  <View key={g.label}>
                    <Txt variant="marginalia" style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4 }}>
                      {g.label}
                    </Txt>
                    {g.items.map(ex => (
                      <Pressable
                        key={ex.id}
                        onPress={() => {
                          setSearch("");
                          onSelect(ex);
                        }}
                        style={({ pressed }) => ({ paddingHorizontal: 12, paddingVertical: 10, backgroundColor: pressed ? theme.raised : "transparent" })}
                      >
                        <Txt variant="label">
                          {ex.name} {ex.targetMuscleGroup ? `(${ex.targetMuscleGroup})` : ""}
                        </Txt>
                      </Pressable>
                    ))}
                  </View>
                ))
              )}
            </ScrollView>
          </View>
          {search.trim() ? (
            <Txt variant="caption" muted>
              {filtered.length} {filtered.length === 1 ? "resultado encontrado" : "resultados encontrados"}
            </Txt>
          ) : null}
        </>
      )}
    </>
  );
}

function NewExerciseSheet({ visible, onClose, workout }: { visible: boolean; onClose: () => void; workout: Workout | null }) {
  const [selectedId, setSelectedId] = useState("");
  const [values, setValues] = useState(EMPTY_EXERCISE);

  const catalog = getCatalogExercises();
  const selected = catalog.find(c => c.id === selectedId);

  const add = () => {
    if (!selected || !workout) return;
    const exercise: Exercise = { ...values, id: generateId(), name: selected.name, catalogExerciseId: selected.id };
    void updateWorkout(workout.id, { exercises: [...(workout.exercises || []), exercise] });
    setValues(EMPTY_EXERCISE);
    setSelectedId("");
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Novo Exercício">
      <ExercisePicker
        selectedLabel={selected ? `${selected.name}${selected.targetMuscleGroup ? ` (${selected.targetMuscleGroup})` : ""}` : null}
        onSelect={ex => setSelectedId(ex.id)}
        onClear={() => setSelectedId("")}
      />
      <NumberFields values={values} onChange={patch => setValues(v => ({ ...v, ...patch }))} />
      <Button label="Adicionar à Ficha" onPress={add} disabled={!selected || !workout} />
    </Sheet>
  );
}

function EditExerciseSheet({ exercise, onChange, workout }: { exercise: Exercise | null; onChange: (e: Exercise | null) => void; workout: Workout | null }) {
  const [picking, setPicking] = useState(false);
  const exerciseId = exercise?.id;
  useEffect(() => setPicking(false), [exerciseId]);

  const catalog = getCatalogExercises();
  const current = exercise
    ? catalog.find(c => c.id === exercise.catalogExerciseId) ?? catalog.find(c => normalizeSearch(c.name) === normalizeSearch(exercise.name))
    : undefined;

  const close = () => {
    setPicking(false);
    onChange(null);
  };
  const save = () => {
    if (!exercise || !workout) return;
    const next: Exercise = { ...exercise, catalogExerciseId: exercise.catalogExerciseId ?? current?.id };
    void updateWorkout(workout.id, { exercises: (workout.exercises || []).map(ex => (ex.id === next.id ? next : ex)) });
    close();
  };
  return (
    <Sheet visible={!!exercise} onClose={close} title="Editar Exercício">
      {exercise ? (
        <>
          <ExercisePicker
            selectedLabel={picking ? null : `${exercise.name}${current?.targetMuscleGroup ? ` (${current.targetMuscleGroup})` : ""}`}
            onSelect={ex => {
              onChange({ ...exercise, name: ex.name, catalogExerciseId: ex.id });
              setPicking(false);
            }}
            onClear={() => setPicking(true)}
          />
          <NumberFields values={exercise} onChange={patch => onChange({ ...exercise, ...patch })} />
          <Button label="Salvar Alterações" onPress={save} />
        </>
      ) : null}
    </Sheet>
  );
}


function NewCatalogSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [name, setName] = useState("");
  const [muscle, setMuscle] = useState("");
  const save = async () => {
    if (!name.trim()) return;
    await addCatalogExercise({ name, targetMuscleGroup: muscle });
    setName("");
    setMuscle("");
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Novo Exercício no Catálogo">
      <Input label="Nome do Exercício" placeholder="Ex: Supino Reto" value={name} onChangeText={setName} />
      <Input label="Grupo Muscular" placeholder="Ex: Peito" value={muscle} onChangeText={setMuscle} />
      <Button label="Adicionar ao Catálogo" onPress={save} disabled={!name.trim()} />
    </Sheet>
  );

}

function EditCatalogSheet({ exercise, onClose }: { exercise: ReturnType<typeof getCatalogExercises>[number] | null; onClose: () => void }) {
  const [name, setName] = useState("");
  const [muscle, setMuscle] = useState("");
  const [loadedId, setLoadedId] = useState<string | null>(null);
  if (exercise && exercise.id !== loadedId) {
    setLoadedId(exercise.id);
    setName(exercise.name);
    setMuscle(exercise.targetMuscleGroup ?? "");
  }
  const save = async () => {
    if (!exercise || !name.trim()) return;
    const ok = await updateCatalogExercise(exercise.id, { name, targetMuscleGroup: muscle });
    if (!ok) {
      notifyError("Exercício não salvo", "Tente de novo.");
      return;
    }
    setLoadedId(null);
    onClose();
  };
  return (
    <Sheet
      visible={!!exercise}
      onClose={() => {
        setLoadedId(null);
        onClose();
      }}
      title="Editar Exercício"
    >
      <Input label="Nome do Exercício" value={name} onChangeText={setName} />
      <Input label="Grupo Muscular" placeholder="Ex: Peito" value={muscle} onChangeText={setMuscle} />
      <Button label="Salvar Alterações" onPress={save} disabled={!name.trim()} />
    </Sheet>
  );
}

// Trocar o exercício durante o treino (máquina ocupada, lesão...). Mantém as séries já preenchidas.
function SwapExerciseSheet({ exercise, onClose, onSwap }: { exercise: LiveExercise | null; onClose: () => void; onSwap: (name: string) => void }) {
  return (
    <Sheet visible={!!exercise} onClose={onClose} title="Trocar exercício">
      {exercise ? (
        <>
          <Txt variant="caption" muted>
            Trocando: {exercise.name}. As séries que você já preencheu ficam.
          </Txt>
          <ExercisePicker
            selectedLabel={null}
            onSelect={ex => {
              onSwap(ex.name);
              onClose();
            }}
            onClear={() => {}}
          />
        </>
      ) : null}
    </Sheet>
  );
}
