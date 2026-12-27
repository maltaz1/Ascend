import { useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { createGoal } from "@/store/goals.store";
import { FREE_LIMITS } from "@/config/planLimits";
import { notifyError, notifyInfo, notifySuccess } from "@/lib/notifications";
import { useStore } from "@/hooks/useStore";
import { useAuth } from "@/hooks/useAuth";
import { Button, EmptyState, Input, Marginalia, Screen, Segmented, Sheet, Txt } from "@/components/ui";
import { LongTermGoalCard, WeeklyGoalCard } from "@/components/rows";
import { COMMON_FREQUENCIES } from "@/lib/weeklyGoals";
import { fonts, resolveColor, useTheme } from "@/theme";
import { Grid, useLayout } from "@/components/responsive";
import { useNewParam } from "@/hooks/useNewParam";
import { Glyph } from "@/components/Glyph";

// Mesmos ícones e tintas do formulário do web.
const EMOJIS = ["📚", "🏃", "💼", "💰", "🎯", "💪", "🧘", "✈", "🎨", "💧", "📷", "🎓"];
const COLORS = ["var(--primary)", "var(--accent)", "#a78bfa", "#6d28d9", "#c084fc", "#ddd6fe", "#9333ea", "#6B7280"];

type LongFilter = "all" | "ongoing" | "completed";

// Porta de pages/Goals.tsx ("Livro de objetivos").
export default function GoalsScreen() {
  const layout = useLayout();
  const data = useStore();
  const { isPro } = useAuth();
  const [filter, setFilter] = useState<LongFilter>("all");
  const [showNew, setShowNew] = useState(false);
  useNewParam(() => setShowNew(true));

  // Semanais em ordem fixa por título (como o web).
  const weekly = data.goals.filter(g => g.type === "semanal").sort((a, b) => a.title.localeCompare(b.title));
  const longTerm = data.goals.filter(g => !g.type || g.type === "longo_prazo");
  const longFiltered = longTerm.filter(g => (filter === "ongoing" ? !g.completedAt : filter === "completed" ? !!g.completedAt : true));

  return (
    <Screen right={layout.desktop ? <Button label="Nova meta" icon="add" onPress={() => setShowNew(true)} /> : undefined}>
      <View style={{ gap: 4, marginTop: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <Txt variant="h2">Metas semanais</Txt>
          {layout.desktop ? null : <Button label="Nova meta" icon="add" compact onPress={() => setShowNew(true)} />}
        </View>
        <Txt variant="caption" muted>
          Recomeça toda segunda
        </Txt>
      </View>

      {weekly.length > 0 ? (
        <>
          <Grid min={400} gap={16}>
            {weekly.map(goal => (
              <WeeklyGoalCard key={goal.id} goal={goal} habits={data.habits} />
            ))}
          </Grid>
        </>
      ) : (
        <EmptyState
          title="Nenhuma meta semanal"
          text="Crie metas que recomeçam toda semana para construir novos hábitos."
          action={{ label: "Criar meta semanal", icon: "add", onPress: () => setShowNew(true) }}
        />
      )}

      <View style={{ marginTop: 8 }}>
        <Txt variant="h2">Metas de longo prazo</Txt>
      </View>
      <Segmented
        kind="stamp"
        options={[
          { value: "all", label: "Todas" },
          { value: "ongoing", label: "Em andamento" },
          { value: "completed", label: "Concluídas" },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {longFiltered.length === 0 ? (
        <EmptyState
          title="Nenhuma meta de longo prazo"
          text="Defina objetivos grandes e acompanhe seu progresso passo a passo."
          action={{ label: "Criar meta", icon: "add", onPress: () => setShowNew(true) }}
        />
      ) : (
        <Grid min={400} gap={16}>
          {longFiltered.map(goal => (
            <LongTermGoalCard key={goal.id} goal={goal} />
          ))}
        </Grid>
      )}

      <NewGoalSheet visible={showNew} onClose={() => setShowNew(false)} isPro={isPro} weeklyCount={weekly.length} longCount={longTerm.length} />
    </Screen>
  );
}

function NewGoalSheet({
  visible,
  onClose,
  isPro,
  weeklyCount,
  longCount,
}: {
  visible: boolean;
  onClose: () => void;
  isPro: boolean;
  weeklyCount: number;
  longCount: number;
}) {
  const theme = useTheme();
  const data = useStore();
  const [type, setType] = useState<"semanal" | "longo_prazo">("longo_prazo");
  const [title, setTitle] = useState("");
  const [emoji, setEmoji] = useState(" ");
  const [color, setColor] = useState(COLORS[0]);
  const [frequency, setFrequency] = useState(4);
  const [habitId, setHabitId] = useState<string | null>(null);
  const [steps, setSteps] = useState<string[]>([""]);
  const [saving, setSaving] = useState(false);
  const tint = resolveColor(color, theme);

  const handleSave = async () => {
    if (!title.trim()) return;
    if (type === "semanal" && !isPro && weeklyCount >= FREE_LIMITS.weeklyGoals) {
      notifyInfo(`Limite de ${FREE_LIMITS.weeklyGoals} metas semanais atingido no plano Free`);
      return;
    }
    if (type === "longo_prazo" && !isPro && longCount >= FREE_LIMITS.goals) {
      notifyInfo(`Limite de ${FREE_LIMITS.goals} meta de longo prazo atingido no plano Free`);
      return;
    }
    setSaving(true);
    const { error } =
      type === "semanal"
        ? await createGoal({ type, title, emoji, color, targetFrequency: frequency, linkedHabitId: habitId })
        : await createGoal({ type, title, emoji, color, steps });
    setSaving(false);
    if (error) {
      notifyError("Erro ao criar meta", error);
      return;
    }
    notifySuccess("Meta criada!");
    setTitle("");
    setSteps([""]);
    setHabitId(null);
    onClose();
  };

  const choice = (selected: boolean) => ({
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: selected ? 1.5 : 1,
    borderColor: selected ? tint : theme.border,
    backgroundColor: selected ? `${tint}26` : "transparent",
  });

  return (
    <Sheet visible={visible} onClose={onClose} title="Nova meta">
      <Marginalia>Tipo de Meta</Marginalia>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {(
          [
            { value: "longo_prazo", label: "Longo Prazo", icon: "flag-outline" },
            { value: "semanal", label: "Semanal", icon: "calendar-outline" },
          ] as const
        ).map(option => {
          const selected = type === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => setType(option.value)}
              style={{ ...choice(selected), flex: 1, padding: 12, borderRadius: 12, alignItems: "center", gap: 6 }}
            >
              <Ionicons name={option.icon} size={16} color={selected ? tint : theme.inkMuted} />
              <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 13 }} color={selected ? tint : theme.ink}>
                {option.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      <Input label="Título" placeholder="Ex: Aprender React" value={title} onChangeText={setTitle} />

      <Marginalia>Ícone</Marginalia>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {EMOJIS.map((item, index) => (
          <Pressable
            key={item}
            onPress={() => setEmoji(item)}
            accessibilityRole="button"
            accessibilityLabel={`Ícone ${index + 1}`}
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: emoji === item ? `${theme.accent}26` : "transparent",
              borderWidth: emoji === item ? 2 : 1,
              borderColor: emoji === item ? theme.accent : theme.border,
            }}
          >
            <Glyph emoji={item} size={18} color={emoji === item ? theme.primaryInk : theme.inkMuted} />
          </Pressable>
        ))}
      </View>

      <Marginalia>Cor da tinta</Marginalia>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {COLORS.map((item, index) => (
          <Pressable
            key={item}
            onPress={() => setColor(item)}
            accessibilityRole="button"
            accessibilityLabel={`Cor ${index + 1}`}
            style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: resolveColor(item, theme), borderWidth: color === item ? 3 : 0, borderColor: theme.ink }}
          />
        ))}
      </View>

      {type === "semanal" ? (
        <>
          <Marginalia>Frequência (vezes por semana)</Marginalia>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {COMMON_FREQUENCIES.map(f => (
              <Pressable key={f.value} onPress={() => setFrequency(f.value)} style={choice(frequency === f.value)}>
                <Txt variant="label">{f.label}</Txt>
              </Pressable>
            ))}
          </View>
          {data.habits.length > 0 ? (
            <>
              <Marginalia>Vincular a um hábito (opcional)</Marginalia>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <Pressable onPress={() => setHabitId(null)} style={choice(habitId === null)}>
                  <Txt variant="label">Manual</Txt>
                </Pressable>
                {data.habits.map(h => (
                  <Pressable
                    key={h.id}
                    onPress={() => {
                      setHabitId(h.id);
                      setTitle(h.title);
                    }}
                    style={choice(habitId === h.id)}
                  >
                    <Txt variant="label">{h.title}</Txt>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
        </>
      ) : (
        <>
          <Marginalia>Etapas</Marginalia>
          {steps.map((step, index) => (
            <Input
              key={index}
              placeholder={`Etapa ${index + 1}`}
              value={step}
              onChangeText={text => setSteps(prev => prev.map((s, i) => (i === index ? text : s)))}
            />
          ))}
          <Button label="+ Adicionar Etapa" variant="ghost" compact onPress={() => setSteps(prev => [...prev, ""])} />
        </>
      )}

      <Button label="Criar meta" onPress={handleSave} loading={saving} disabled={!title.trim()} />
    </Sheet>
  );
}
