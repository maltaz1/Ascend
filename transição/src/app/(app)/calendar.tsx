import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { confirm } from "@/lib/confirm";
import Ionicons from "@expo/vector-icons/Ionicons";
import { getTodayString, toYYYYMMDD } from "@/lib/store";
import { addAppointment, deleteAppointment, updateAppointment, getAppointmentsForDate, loadAppointments } from "@/store/appointments.store";
import {
  addCalendarNote,
  deleteCalendarNote,
  getCalendarNoteForDate,
  loadCalendarNotes,
} from "@/store/calendar-notes.store";
import { APPOINTMENT_CATEGORIES, APPOINTMENT_COLORS, type Appointment, type CalendarNote } from "@/store/calendar.types";
import { notifyError, notifyInfo, notifySuccess } from "@/lib/notifications";
import { IS_DEMO } from "@/demo";
import { useStore } from "@/hooks/useStore";
import { Button, Card, Input, Marginalia, Screen, Sheet, Txt } from "@/components/ui";
import { longDate, TaskCard } from "@/components/rows";
import { TimeField } from "@/components/TimeField";
import { fonts, resolveColor, useTheme } from "@/theme";
import { Columns, useLayout } from "@/components/responsive";
import { Glyph, stripEmoji } from "@/components/Glyph";

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];

// Porta de pages/CalendarView.tsx (tarefas, compromissos e anotações por dia).
export default function CalendarScreen() {
  const theme = useTheme();
  const layout = useLayout();
  const data = useStore();
  const today = getTodayString();
  // O Início abre o calendário num dia com /calendar?data=AAAA-MM-DD.
  const { data: dataParam } = useLocalSearchParams<{ data?: string }>();
  const initial = typeof dataParam === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dataParam) ? dataParam : today;
  const [cursor, setCursor] = useState(() => new Date(`${initial}T12:00:00`));
  const [selected, setSelected] = useState(initial);
  const [editingApt, setEditingApt] = useState<Appointment | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [notes, setNotes] = useState<CalendarNote[]>([]);
  const [noteText, setNoteText] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showNote, setShowNote] = useState(false);

  const reload = useCallback(async () => {
    if (IS_DEMO) return;
    const [apts, nts] = await Promise.all([loadAppointments(), loadCalendarNotes()]);
    setAppointments(apts);
    setNotes(nts);
  }, []);

  useEffect(() => {
    if (IS_DEMO) return;
    let active = true;
    void Promise.all([loadAppointments(), loadCalendarNotes()]).then(([apts, nts]) => {
      if (!active) return;
      setAppointments(apts);
      setNotes(nts);
    });
    return () => {
      active = false;
    };
  }, []);

  const note = getCalendarNoteForDate(notes, selected);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const dayTasks = data.tasks.filter(t => t.date === selected);
  const dayApts = getAppointmentsForDate(appointments, selected).sort((a, b) => a.startTime.localeCompare(b.startTime));

  // CalendarNoteModal do web: sempre cria uma anotação nova para o dia.
  const saveNote = async () => {
    if (!noteText.trim()) {
      notifyInfo("Anotação não pode estar vazia");
      return false;
    }
    try {
      const created = await addCalendarNote({ content: noteText.trim(), date: selected });
      if (!created) {
        notifyError("Erro ao criar anotação");
        return false;
      }
      notifySuccess("Anotação criada!");
      setNoteText("");
      void reload();
      return true;
    } catch {
      notifyError("Erro ao salvar anotação");
      return false;
    }
  };

  const removeNote = (id: string) =>
    confirm({
      title: "Excluir anotação?",
      message: "Esta anotação será apagada e não dá para desfazer.",
      confirmLabel: "Excluir anotação",
      danger: true,
      onConfirm: async () => {
        await deleteCalendarNote(id);
        notifySuccess("Anotação excluída!");
        void reload();
      },
    });

  const removeApt = (apt: Appointment) =>
    confirm({
      title: "Excluir compromisso?",
      message: `"${apt.title}" será apagado e não dá para desfazer.`,
      confirmLabel: "Excluir compromisso",
      danger: true,
      onConfirm: async () => {
        await deleteAppointment(apt.id);
        notifySuccess("Compromisso excluído!");
        void reload();
      },
    });

  const goToToday = () => {
    setCursor(new Date());
    setSelected(today);
  };

  // Grade de 6 semanas com os dias dos meses vizinhos apagados (como no site).
  const firstWeekday = new Date(year, month, 1).getDay();
  const grid = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(year, month, 1 - firstWeekday + i);
    return { key: toYYYYMMDD(d), day: d.getDate(), inMonth: d.getMonth() === month };
  });
  const dayGoals = data.goals.filter(g => g.deadline === selected);
  const goalsCount = dayGoals.length;

  return (
    <Screen title="Calendário" subtitle="Visão geral de tarefas e metas" right={<Button label="Hoje" icon="today-outline" variant="soft" compact onPress={goToToday} />}>
      <Columns ratio={[3, 2]} gap={28}>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <CalArrow icon="chevron-back" label="Mês anterior" onPress={() => setCursor(new Date(year, month - 1, 1))} />
          <Txt variant="h2" style={{ flex: 1, textAlign: "center" }}>
            {MONTHS[month]} {year}
          </Txt>
          <CalArrow icon="chevron-forward" label="Próximo mês" onPress={() => setCursor(new Date(year, month + 1, 1))} />
        </View>
        <View style={{ flexDirection: "row" }}>
          {WEEK.map((d, i) => (
            <Txt key={i} style={{ flex: 1, textAlign: "center", fontFamily: fonts.bodyBold, fontSize: 11 }} muted>
              {d}
            </Txt>
          ))}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {grid.map(({ key, day, inMonth }) => {
            const isSel = key === selected;
            const isToday = key === today;
            const list = data.tasks.filter(t => t.date === key);
            const cellGoals = data.goals.filter(g => g.deadline === key);
            const marks = [
              list.some(t => t.completed) ? "done" : null,
              list.some(t => !t.completed && t.date >= today) ? "pending" : null,
              list.some(t => !t.completed && t.date < today) ? "overdue" : null,
              appointments.some(a => a.date === key) ? "appointment" : null,
            ].filter(Boolean) as MarkKind[];
            const dayLabel = `${day} de ${MONTHS[new Date(`${key}T12:00:00`).getMonth()].toLowerCase()}${
              list.length ? `, ${list.length} ${list.length === 1 ? "tarefa" : "tarefas"}` : ""
            }${marks.includes("overdue") ? ", com atrasada" : ""}${isToday ? ", hoje" : ""}`;
            return (
              <View key={key} style={{ width: `${100 / 7}%`, padding: 2.5 }}>
                <Pressable
                  onPress={() => {
                    if (!inMonth) setCursor(new Date(`${key}T12:00:00`));
                    setSelected(key);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={dayLabel}
                  accessibilityState={{ selected: isSel }}
                  style={{
                    aspectRatio: layout.wide ? 1.25 : 0.92,
                    borderRadius: 10,
                    alignItems: "center",
                    paddingTop: 8,
                    gap: 6,
                    // Escolhido: preenchido. Hoje: só contorno. Assim os dois nunca se confundem.
                    backgroundColor: !inMonth ? "transparent" : isSel ? theme.primarySolid : theme.raised,
                    borderWidth: isToday && !isSel ? 2 : 0,
                    borderColor: theme.primaryInk,
                    opacity: inMonth ? 1 : 0.35,
                  }}
                >
                  <Txt style={{ fontFamily: isToday || isSel ? fonts.display : fonts.bodySemi, fontSize: 13 }} color={isSel ? "#fff" : isToday ? theme.primaryInk : theme.ink}>
                    {day}
                  </Txt>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 2 }}>
                    {marks.map(kind => (
                      <Mark key={kind} kind={kind} color={isSel ? "#fff" : theme.primaryInk} size={9} />
                    ))}
                    {cellGoals.slice(0, 2).map(g => (
                      <Glyph key={g.id} emoji={g.emoji} size={10} />
                    ))}
                  </View>
                </Pressable>
              </View>
            );
          })}
        </View>
        <View style={{ height: 1, backgroundColor: theme.border }} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {(
            [
              { k: "done", l: "Concluída" },
              { k: "pending", l: "Pendente" },
              { k: "overdue", l: "Atrasada" },
              { k: "appointment", l: "Compromisso" },
            ] as { k: MarkKind; l: string }[]
          ).map(item => (
            <View key={item.l} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Mark kind={item.k} color={theme.primaryInk} size={13} />
              <Txt variant="caption" muted>
                {item.l}
              </Txt>
            </View>
          ))}
        </View>
      </Card>

      <View style={{ gap: 16 }}>
      <Card style={{ gap: 4 }}>
        <Txt variant="h2">{longDate(new Date(`${selected}T12:00:00`))}</Txt>
        <Txt variant="caption" muted>
          {dayTasks.length} {dayTasks.length === 1 ? "tarefa" : "tarefas"} · {goalsCount} {goalsCount === 1 ? "meta" : "metas"}
        </Txt>
      </Card>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button
            label="Compromisso"
            icon="add"
            onPress={() => {
              setEditingApt(null);
              setShowNew(true);
            }}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Anotação" icon="add" variant="ghost" onPress={() => setShowNote(true)} />
        </View>
      </View>

      {dayTasks.length === 0 && dayGoals.length === 0 && dayApts.length === 0 && !note ? (
        <Txt variant="label" muted>
          Nada marcado para este dia.
        </Txt>
      ) : null}

      {dayTasks.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Marginalia>Tarefas</Marginalia>
          {dayTasks.map(task => {
            const toTasks = () => router.push(`/tasks?data=${task.date}`);
            return <TaskCard key={task.id} task={task} onPress={toTasks} onDelete={task.isRecurring || task.parentId ? toTasks : undefined} />;
          })}
        </View>
      ) : null}

      {dayGoals.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Marginalia>Metas (prazo)</Marginalia>
          {dayGoals.map(goal => {
            const color = resolveColor(goal.color, theme);
            return (
              <View key={goal.id} style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: `${color}40`, backgroundColor: `${color}14` }}>
                <Glyph emoji={goal.emoji} size={16} />
                <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>
                  {goal.title}
                </Txt>
                {goal.completedAt ? <Ionicons name="checkmark-circle" size={14} color={theme.success} /> : null}
              </View>
            );
          })}
        </View>
      ) : null}

      {dayApts.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Marginalia>Compromissos</Marginalia>
          {dayApts.map(apt => (
            <View key={apt.id} style={{ flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface }}>
              <Pressable
                onPress={() => {
                  setEditingApt(apt);
                  setShowNew(true);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Editar compromisso ${apt.title}, ${apt.startTime} às ${apt.endTime}`}
                style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, padding: 12, minHeight: 44 }}
              >
                <Mark kind="appointment" color={theme.primaryInk} size={14} />
                <View style={{ flex: 1 }}>
                  <Txt variant="caption" color={theme.primaryInk} style={{ fontFamily: fonts.bodyBold }}>
                    {apt.startTime} - {apt.endTime}
                  </Txt>
                  <Txt variant="label" numberOfLines={1}>
                    {apt.title}
                  </Txt>
                  {apt.category ? (
                    <Txt variant="caption" muted style={{ fontSize: 11 }}>
                      {stripEmoji(apt.category)}
                    </Txt>
                  ) : null}
                </View>
              </Pressable>
              <Pressable onPress={() => removeApt(apt)} accessibilityLabel="Excluir compromisso" style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="trash-outline" size={18} color={theme.inkMuted} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {note ? (
        <Card>
          <Marginalia>Anotação</Marginalia>
          <Txt style={{ lineHeight: 20 }}>{note.content}</Txt>
          <Button label="Excluir anotação" variant="ghost" compact onPress={() => removeNote(note.id)} />
        </Card>
      ) : null}
      </View>
      </Columns>

      <AppointmentSheet
        visible={showNew}
        date={selected}
        appointment={editingApt}
        onClose={() => {
          setShowNew(false);
          setEditingApt(null);
        }}
        onSaved={reload}
      />
      <Sheet visible={showNote} onClose={() => setShowNote(false)} title="Nova Anotação">
        <Input label="Anotação *" value={noteText} onChangeText={setNoteText} placeholder="Escreva sua anotação para este dia..." multiline />
        <Txt variant="caption" muted>
          {noteText.length} caracteres
        </Txt>
        <Button
          label="Salvar"
          onPress={async () => {
            if (await saveNote()) setShowNote(false);
          }}
        />
      </Sheet>
    </Screen>
  );
}

function CalArrow({ icon, label, onPress }: { icon: "chevron-back" | "chevron-forward"; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityLabel={label}
      style={{ width: 44, height: 44, borderRadius: 13, borderWidth: 1, borderColor: theme.border, alignItems: "center", justifyContent: "center" }}
    >
      <Ionicons name={icon} size={16} color={theme.ink} />
    </Pressable>
  );
}

type MarkKind = "done" | "pending" | "overdue" | "appointment";
const MARK_ICON: Record<MarkKind, keyof typeof Ionicons.glyphMap> = {
  done: "checkmark-circle",
  pending: "ellipse-outline",
  overdue: "alert-circle",
  appointment: "square",
};

// Marca com forma (a mesma na grade e na legenda), para não depender só do tom de roxo.
function Mark({ kind, color, size }: { kind: MarkKind; color: string; size: number }) {
  return <Ionicons name={MARK_ICON[kind]} size={size} color={color} accessibilityElementsHidden importantForAccessibility="no" />;
}

function AppointmentSheet({
  visible,
  date,
  appointment,
  onClose,
  onSaved,
}: {
  visible: boolean;
  date: string;
  appointment: Appointment | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const theme = useTheme();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startTime, setStartTime] = useState<string | null>("09:00");
  const [endTime, setEndTime] = useState<string | null>("10:00");
  const [startInvalid, setStartInvalid] = useState(false);
  const [endInvalid, setEndInvalid] = useState(false);
  const [category, setCategory] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [lastOpened, setLastOpened] = useState<string | null>(null);

  // Preenche o formulário toda vez que abre (novo ou edição).
  const openKey = visible ? appointment?.id ?? "new" : null;
  if (openKey !== lastOpened) {
    setLastOpened(openKey);
    if (visible) {
      setTitle(appointment?.title ?? "");
      setDescription(appointment?.description ?? "");
      setStartTime(appointment?.startTime ?? "09:00");
      setEndTime(appointment?.endTime ?? "10:00");
      setCategory(appointment?.category ?? "");
    }
  }

  const complete = !!startTime && !!endTime;
  const typedInvalid = startInvalid || endInvalid;
  const valid = complete && !typedInvalid && endTime > startTime;

  const save = async () => {
    if (!title.trim()) {
      notifyInfo("Título é obrigatório");
      return;
    }
    if (!valid || !startTime || !endTime) return;
    setSaving(true);
    try {
      if (appointment) {
        // Edição mantém a cor que o compromisso já tinha.
        await updateAppointment(appointment.id, { title: title.trim(), description: description.trim(), startTime, endTime, category: category || undefined });
      } else {
        const created = await addAppointment({ title: title.trim(), description: description.trim() || undefined, startTime, endTime, date, category: category || undefined, color: APPOINTMENT_COLORS[0].value });
        if (!created) {
          notifyError("Erro ao criar compromisso");
          return;
        }
      }
    } catch {
      notifyError("Erro ao salvar compromisso");
      return;
    } finally {
      setSaving(false);
    }
    notifySuccess(appointment ? "Compromisso atualizado!" : "Compromisso criado!");
    onSaved();
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={appointment ? "Editar compromisso" : "Novo compromisso"}>
      <Txt variant="label" muted>
        {new Date(`${appointment?.date ?? date}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })}
      </Txt>
      <Input label="Título *" value={title} onChangeText={setTitle} placeholder="Ex: Reunião com cliente" />
      <TimeField label="Início" value={startTime} onChange={setStartTime} onInvalidChange={setStartInvalid} />
      <TimeField label="Término" value={endTime} onChange={setEndTime} onInvalidChange={setEndInvalid} />
      {!valid && !typedInvalid && (
        <Txt variant="caption" color={theme.danger}>
          {complete ? "Hora de término deve ser após a hora de início" : "Escolha o início e o término (de 00:00 a 23:59)"}
        </Txt>
      )}
      <Input label="Descrição" value={description} onChangeText={setDescription} placeholder="Adicione detalhes sobre o compromisso..." multiline />
      <Marginalia>Categoria</Marginalia>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {APPOINTMENT_CATEGORIES.map(c => (
          <Pressable
            key={c}
            onPress={() => setCategory(category === c ? "" : c)}
            accessibilityRole="button"
            accessibilityState={{ selected: category === c }}
            style={{
              minHeight: 44,
              justifyContent: "center",
              paddingHorizontal: 12,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: category === c ? theme.primary : theme.border,
              backgroundColor: category === c ? theme.primarySoft : "transparent",
            }}
          >
            <Txt variant="label">{stripEmoji(c)}</Txt>
          </Pressable>
        ))}
      </View>
      <Button label={appointment ? "Salvar alterações" : "Criar compromisso"} onPress={save} loading={saving} disabled={!valid || !title.trim()} />
    </Sheet>
  );
}
