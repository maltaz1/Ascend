import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { deleteTask, getTodayString, toYYYYMMDD, type Task } from "@/lib/store";
import { deleteRecurringOccurrence, deleteRecurringSeries, generateRecurringForDate, saveTask } from "@/store/tasks.store";
import { countTasksCreatedThisWeek, FREE_LIMITS } from "@/config/planLimits";
import { notifyError, notifyInfo, notifySuccess, notifyWarning } from "@/lib/notifications";
import { useStore } from "@/hooks/useStore";
import { useAuth } from "@/hooks/useAuth";
import { Button, Card, EmptyState, IconButton, Input, Marginalia, Screen, Segmented, Sheet, Stamp, Txt } from "@/components/ui";
import { longDate, TaskCard, toggleTask } from "@/components/rows";
import { DateStrip } from "@/components/DateStrip";
import { DAY_MARK_ICON, MonthCalendar, type DayMark } from "@/components/MonthCalendar";
import { RecurrenceSection } from "@/components/RecurrenceSection";
import type { RecurrenceConfig } from "@/types/recurrence";
import { formatTag, parseTag, type ActionId, type AttrId } from "@/lib/attributes";
import { AttributePicker } from "@/components/AttributePicker";
import { TimeField } from "@/components/TimeField";
import { askReminderPermission, remindersSupported } from "@/lib/reminders";
import { fonts, useTheme } from "@/theme";
import { confirm } from "@/lib/confirm";
import { Columns, useLayout } from "@/components/responsive";
import { useNewParam } from "@/hooks/useNewParam";

const PRIORITIES: { value: Task["priority"]; label: string }[] = [
  { value: "low", label: "Baixa" },
  { value: "medium", label: "Média" },
  { value: "high", label: "Alta" },
];

const EMPTY_RECURRENCE: RecurrenceConfig = { type: "never", endType: "never", status: "active" };

type Filter = "all" | "pending" | "completed" | "overdue";
type HistoryFilter = "all" | "pending" | "completed";

const isRecurringTask = (task: Task) => task.isRecurring || !!task.parentId;

// Porta de pages/Tasks.tsx: calendário, histórico, filtros, busca, lista,
// geração de ocorrências recorrentes e exclusão de recorrentes.
export default function TasksScreen() {
  const theme = useTheme();
  const layout = useLayout();
  const data = useStore();
  const { isPro } = useAuth();
  const today = getTodayString();
  // O Início e o Calendário abrem esta tela num dia (?data=) ou já filtrada em atrasadas (?filtro=atrasadas).
  const params = useLocalSearchParams<{ data?: string; filtro?: string }>();
  const [selectedDate, setSelectedDate] = useState(typeof params.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.data) ? params.data : today);
  const [filter, setFilter] = useState<Filter>(params.filtro === "atrasadas" ? "overdue" : "all");
  const [showMonth, setShowMonth] = useState(false);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Task | null>(null);
  const [showSheet, setShowSheet] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [generating, setGenerating] = useState(true);
  const [deleteRecurring, setDeleteRecurring] = useState<Task | null>(null);
  const [deletingAll, setDeletingAll] = useState(false);

  const runGeneration = async (date: string) => {
    setGenerating(true);
    try {
      await generateRecurringForDate(date);
    } catch (err) {
      console.error("Erro ao gerar ocorrências:", err);
    } finally {
      setGenerating(false);
    }
  };

  // Ao abrir: gera as ocorrências recorrentes que faltam a partir de hoje (como no web).
  useEffect(() => {
    let active = true;
    generateRecurringForDate(today)
      .catch(err => console.error("Erro ao gerar ocorrências:", err))
      .finally(() => active && setGenerating(false));
    return () => {
      active = false;
    };
  }, [today]);

  const selectDate = (date: string) => {
    setSelectedDate(date);
    void runGeneration(date);
  };

  const q = search.trim().toLowerCase();
  // "Atrasadas" olha todos os dias anteriores a hoje, não só o dia escolhido.
  const overdueAll = data.tasks.filter(task => !task.completed && task.date < today);
  const dayTasks =
    filter === "overdue"
      ? overdueAll.filter(task => !q || task.title.toLowerCase().includes(q))
      : data.tasks.filter(task => {
          if (task.date !== selectedDate) return false;
          if (q && !task.title.toLowerCase().includes(q)) return false;
          if (filter === "pending") return !task.completed;
          if (filter === "completed") return task.completed;
          return true;
        });
  // Tarefas com horário vêm primeiro, na ordem do relógio; as sem horário mantêm a ordem de antes.
  // Atrasadas: o dia mais recente primeiro.
  if (filter === "overdue") dayTasks.sort((a, b) => b.date.localeCompare(a.date) || (a.time ?? "99:99").localeCompare(b.time ?? "99:99"));
  else dayTasks.sort((a, b) => (a.time ?? "99:99").localeCompare(b.time ?? "99:99"));
  const dayMarks = (key: string): DayMark[] => {
    const list = data.tasks.filter(t => t.date === key);
    const marks: DayMark[] = [];
    if (list.some(t => t.completed)) marks.push("done");
    if (list.some(t => !t.completed && t.date >= today)) marks.push("pending");
    if (list.some(t => !t.completed && t.date < today)) marks.push("overdue");
    return marks;
  };
  const createdThisWeek = countTasksCreatedThisWeek(data.tasks);

  const openNew = () => {
    setEditing(null);
    setShowSheet(true);
  };
  useNewParam(openNew);

  const handleDeleteOccurrence = async () => {
    if (!deleteRecurring) return;
    const { error } = await deleteRecurringOccurrence(deleteRecurring);
    setDeleteRecurring(null);
    if (error) notifyError("Não foi possível remover a tarefa", error);
    else notifySuccess("Ocorrência excluída deste dia");
  };

  const handleDeleteAll = async () => {
    if (!deleteRecurring) return;
    setDeletingAll(true);
    const { error } = await deleteRecurringSeries(deleteRecurring);
    setDeletingAll(false);
    setDeleteRecurring(null);
    if (error) notifyError("Não foi possível remover a tarefa", error);
    else notifySuccess("Tarefa recorrente e todas as ocorrências excluídas");
  };

  const label = longDate(new Date(`${selectedDate}T12:00:00`));
  const title = label.charAt(0).toUpperCase() + label.slice(1);

  return (
    <Screen>
      <Columns ratio={[4, 6]} gap={28}>
      <Card>
        {layout.wide || showMonth ? (
          <MonthCalendar value={selectedDate} onChange={selectDate} selectedStyle="filled" marks={dayMarks} />
        ) : (
          <WeekRow value={selectedDate} onChange={selectDate} marks={dayMarks} />
        )}
        {!layout.wide ? <Button label={showMonth ? "Ver só a semana" : "Ver o mês"} icon={showMonth ? "chevron-up" : "calendar-outline"} variant="soft" compact onPress={() => setShowMonth(v => !v)} /> : null}
        <View style={{ height: 1, backgroundColor: theme.border }} />
        <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap" }}>
          <LegendMark kind="pending" label="Pendente" />
          <LegendMark kind="done" label="Concluída" />
          <LegendMark kind="overdue" label="Atrasada" />
        </View>
      </Card>

      <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Txt variant="h2" style={{ flex: 1 }} numberOfLines={1}>
          {filter === "overdue" ? "Atrasadas" : title}
        </Txt>
        <IconButton icon="time-outline" label="Histórico" onPress={() => setShowHistory(true)} />
        <IconButton icon="add" label="Nova Tarefa" onPress={openNew} filled />
      </View>

      <Segmented
        kind="stamp"
        options={[
          { value: "all", label: "Todas" },
          { value: "pending", label: "Pendentes" },
          { value: "completed", label: "Concluídas" },
          { value: "overdue", label: overdueAll.length > 0 ? `Atrasadas (${overdueAll.length})` : "Atrasadas" },
        ]}
        value={filter}
        onChange={setFilter}
      />

      <Input icon="search" placeholder="Buscar tarefas..." value={search} onChangeText={setSearch} />

      {generating ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 }}>
          <ActivityIndicator size="small" color={theme.inkMuted} />
          <Txt variant="caption" muted>
            Gerando ocorrências recorrentes...
          </Txt>
        </View>
      ) : dayTasks.length === 0 ? (
        <Card>
          {filter === "overdue" && !search ? (
            <EmptyState text="Nada atrasado. Tudo em dia." />
          ) : (
            <>
              <EmptyState text={search ? "Nenhuma tarefa encontrada" : "Nenhuma tarefa para este dia"} />
              <Txt variant="caption" muted style={{ textAlign: "center" }}>
                {search ? "Tente buscar por outro termo." : "Adicione uma tarefa para começar a evoluir. Cada tarefa concluída te dá XP!"}
              </Txt>
              {!search ? <Button label="Adicionar tarefa" icon="add" onPress={openNew} /> : null}
            </>
          )}
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {dayTasks.map((task, idx) => (
            <View key={task.id} style={{ gap: 6 }}>
              {filter === "overdue" && (idx === 0 || dayTasks[idx - 1].date !== task.date) ? (
                <Txt variant="caption" muted style={{ marginTop: idx === 0 ? 0 : 6 }}>
                  {(() => {
                    const l = longDate(new Date(`${task.date}T12:00:00`));
                    return l.charAt(0).toUpperCase() + l.slice(1);
                  })()}
                </Txt>
              ) : null}
            <TaskCard
              task={task}
              onPress={() => {
                setEditing(task);
                setShowSheet(true);
              }}
              onDelete={isRecurringTask(task) ? () => setDeleteRecurring(task) : undefined}
            />
            </View>
          ))}
        </View>
      )}
      </View>
      </Columns>

      {!isPro && (
        <Txt variant="caption" muted style={{ textAlign: "center" }}>
          {createdThisWeek}/{FREE_LIMITS.tasksPerWeek} tarefas criadas nesta semana (plano grátis)
        </Txt>
      )}

      <TaskSheet
        visible={showSheet}
        task={editing}
        defaultDate={selectedDate}
        isPro={isPro}
        tasks={data.tasks}
        onClose={() => {
          setShowSheet(false);
          setEditing(null);
        }}
        onDelete={target => {
          setShowSheet(false);
          setEditing(null);
          if (isRecurringTask(target)) setDeleteRecurring(target);
          else
            confirm({
              title: "Excluir tarefa?",
              message: `"${target.title}" será apagada e não dá para desfazer.`,
              confirmLabel: "Excluir tarefa",
              danger: true,
              onConfirm: () => void deleteTask(target.id),
            });
        }}
      />

      <HistorySheet visible={showHistory} onClose={() => setShowHistory(false)} tasks={data.tasks} today={today} onSelectDate={selectDate} />

      <Sheet visible={!!deleteRecurring} onClose={() => setDeleteRecurring(null)} title="Excluir tarefa recorrente">
        <Txt variant="body" muted>
          “{deleteRecurring?.title}” é uma tarefa recorrente. O que você quer excluir?
        </Txt>
        <Button label="Excluir de todos os dias" variant="danger" icon="trash-outline" onPress={handleDeleteAll} loading={deletingAll} />
        <Button label="Excluir apenas esta ocorrência" variant="ghost" icon="calendar-outline" onPress={handleDeleteOccurrence} />
        <Button label="Cancelar" variant="soft" onPress={() => setDeleteRecurring(null)} />
      </Sheet>
    </Screen>
  );
}

function LegendMark({ kind, label }: { kind: DayMark; label: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Ionicons name={DAY_MARK_ICON[kind]} size={13} color={theme.primaryInk} />
      <Txt variant="caption" muted>
        {label}
      </Txt>
    </View>
  );
}

// Faixa da semana (celular): mostra os 7 dias do dia escolhido, para a lista aparecer logo ao abrir.
function WeekRow({ value, onChange, marks }: { value: string; onChange: (date: string) => void; marks: (date: string) => DayMark[] }) {
  const theme = useTheme();
  const today = getTodayString();
  const base = new Date(`${value}T12:00:00`);
  const sunday = new Date(base);
  sunday.setDate(base.getDate() - base.getDay());
  const shift = (delta: number) => {
    const d = new Date(base);
    d.setDate(base.getDate() + delta);
    onChange(toYYYYMMDD(d));
  };
  const month = base.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <IconButton icon="chevron-back" label="Semana anterior" onPress={() => shift(-7)} />
        <Txt variant="h2" style={{ flex: 1, textAlign: "center" }}>
          {month.charAt(0).toUpperCase() + month.slice(1)}
        </Txt>
        <IconButton icon="chevron-forward" label="Próxima semana" onPress={() => shift(7)} />
      </View>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {Array.from({ length: 7 }, (_, i) => {
          const d = new Date(sunday);
          d.setDate(sunday.getDate() + i);
          const key = toYYYYMMDD(d);
          const selected = key === value;
          const isToday = key === today;
          const dayMarks = marks(key);
          return (
            <Pressable
              key={key}
              onPress={() => onChange(key)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${d.getDate()} de ${d.toLocaleDateString("pt-BR", { month: "long" })}${isToday ? ", hoje" : ""}`}
              style={{
                flex: 1,
                minHeight: 64,
                alignItems: "center",
                gap: 3,
                paddingVertical: 8,
                borderRadius: 14,
                backgroundColor: selected ? theme.primarySolid : "transparent",
                borderWidth: isToday && !selected ? 2 : 0,
                borderColor: theme.primaryInk,
              }}
            >
              <Txt variant="caption" color={selected ? "rgba(255,255,255,0.85)" : theme.inkMuted}>
                {["D", "S", "T", "Q", "Q", "S", "S"][i]}
              </Txt>
              <Txt style={{ fontFamily: fonts.display, fontSize: 16 }} color={selected ? "#fff" : theme.ink}>
                {d.getDate()}
              </Txt>
              <View style={{ flexDirection: "row", gap: 2, height: 10, alignItems: "center" }}>
                {dayMarks.slice(0, 3).map(kind => (
                  <Ionicons key={kind} name={DAY_MARK_ICON[kind]} size={9} color={selected ? "#fff" : theme.primaryInk} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Histórico (TaskHistoryModal do web)
// ---------------------------------------------------------------------------

function HistorySheet({
  visible,
  onClose,
  tasks,
  today,
  onSelectDate,
}: {
  visible: boolean;
  onClose: () => void;
  tasks: Task[];
  today: string;
  onSelectDate: (date: string) => void;
}) {
  const theme = useTheme();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<HistoryFilter>("all");

  const historyTasks = useMemo(() => tasks.filter(task => task.date < today), [tasks, today]);
  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = historyTasks
      .filter(task => {
        if (q && !`${task.title} ${task.description || ""}`.toLowerCase().includes(q)) return false;
        if (filter === "pending") return !task.completed;
        if (filter === "completed") return task.completed;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const map = new Map<string, Task[]>();
    filtered.forEach(task => map.set(task.date, [...(map.get(task.date) || []), task]));
    return Array.from(map.entries());
  }, [historyTasks, search, filter]);

  const completedCount = historyTasks.filter(task => task.completed).length;
  const pendingCount = historyTasks.length - completedCount;

  return (
    <Sheet visible={visible} onClose={onClose} title="Histórico de tarefas">
      <View style={{ flexDirection: "row", gap: 8 }}>
        <CountBox label="Concluídas" value={completedCount} color={theme.success} />
        <CountBox label="Pendentes" value={pendingCount} color={theme.warning} />
        <CountBox label="Total" value={historyTasks.length} color={theme.inkMuted} />
      </View>
      <Input icon="search" placeholder="Buscar no histórico..." value={search} onChangeText={setSearch} />
      <Segmented
        kind="stamp"
        options={[
          { value: "all", label: "Todas" },
          { value: "pending", label: "Pendentes" },
          { value: "completed", label: "Concluídas" },
        ]}
        value={filter}
        onChange={setFilter}
      />

      {groups.length === 0 ? (
        <Card style={{ alignItems: "center", gap: 6 }}>
          <Ionicons name="time-outline" size={28} color={theme.inkMuted} />
          <Txt variant="bodyStrong">Nenhum registro encontrado</Txt>
          <Txt variant="caption" muted style={{ textAlign: "center" }}>
            Tente ajustar a busca ou o filtro para ver outras tarefas.
          </Txt>
        </Card>
      ) : (
        groups.map(([date, dateTasks]) => {
          const done = dateTasks.filter(t => t.completed).length;
          const dayLabel = longDate(new Date(`${date}T12:00:00`));
          return (
            <Card key={date} style={{ gap: 0, padding: 0, overflow: "hidden" }}>
              <Pressable
                onPress={() => {
                  onSelectDate(date);
                  onClose();
                }}
                accessibilityLabel="Abrir este dia na lista de tarefas"
                style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderBottomWidth: 1, borderBottomColor: theme.border }}
              >
                <Ionicons name="calendar-outline" size={22} color={theme.primary} />
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong" numberOfLines={1}>
                    {dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1)}
                  </Txt>
                  <Txt variant="caption" muted>
                    {dateTasks.length} {dateTasks.length === 1 ? "tarefa" : "tarefas"} · {done} concluída{done === 1 ? "" : "s"}
                  </Txt>
                </View>
              </Pressable>
              {dateTasks.map(task => (
                <View key={task.id} style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 14, paddingVertical: 12 }}>
                  <Pressable
                    onPress={() => void toggleTask(task)}
                    accessibilityLabel={task.completed ? `Desmarcar ${task.title}` : `Marcar ${task.title} como concluída`}
                    style={{
                      marginTop: 2,
                      width: 24,
                      height: 24,
                      borderRadius: 8,
                      borderWidth: 2,
                      alignItems: "center",
                      justifyContent: "center",
                      borderColor: task.completed ? theme.success : theme.border,
                      backgroundColor: task.completed ? `${theme.success}1a` : "transparent",
                    }}
                  >
                    {task.completed ? <Ionicons name="checkmark" size={14} color={theme.success} /> : null}
                  </Pressable>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                      <Txt variant="bodyStrong" muted={task.completed} style={{ textDecorationLine: task.completed ? "line-through" : "none" }}>
                        {task.title}
                      </Txt>
                      {task.isRecurring && task.recurrence ? <Stamp label="Recorrente" tone="violet" icon="repeat" /> : null}
                      <Stamp label={task.completed ? "Concluída" : "Pendente"} tone={task.completed ? "green" : "amber"} />
                    </View>
                    {task.description ? (
                      <Txt variant="caption" muted>
                        {task.description}
                      </Txt>
                    ) : null}
                    <Txt variant="caption" muted style={{ fontSize: 10 }}>
                      Prioridade: {PRIORITIES.find(p => p.value === task.priority)?.label || "Média"}
                    </Txt>
                  </View>
                </View>
              ))}
            </Card>
          );
        })
      )}

      <Txt variant="caption" muted>
        O histórico mostra somente tarefas de dias anteriores a hoje. Toque no dia para abrir a lista correspondente ou use o botão ao lado da tarefa para marcar e desmarcar sem sair do histórico.
      </Txt>
    </Sheet>
  );
}

function CountBox({ label, value, color }: { label: string; value: number; color: string }) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: `${color}1a` }}>
      <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 0.8, textTransform: "uppercase" }} color={color}>
        {label}
      </Txt>
      <Txt variant="h2">{value}</Txt>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Nova / editar tarefa (TaskModal do web)
// ---------------------------------------------------------------------------

function TaskSheet({
  visible,
  task,
  defaultDate,
  isPro,
  tasks,
  onClose,
  onDelete,
}: {
  visible: boolean;
  task: Task | null;
  defaultDate: string;
  isPro: boolean;
  tasks: Task[];
  onClose: () => void;
  onDelete: (task: Task) => void;
}) {
  const theme = useTheme();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState<string | null>(null);
  const [timeInvalid, setTimeInvalid] = useState(false);
  const [priority, setPriority] = useState<Task["priority"]>("medium");
  const [recurrence, setRecurrence] = useState<RecurrenceConfig>(EMPTY_RECURRENCE);
  const [attrId, setAttrId] = useState<AttrId | null>(null);
  const [action, setAction] = useState<ActionId>("habito");
  const [showRecurrence, setShowRecurrence] = useState(false);
  const [activeTab, setActiveTab] = useState<"edit" | "recurrence">("edit");
  const [saving, setSaving] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [lastOpened, setLastOpened] = useState<string | null>(null);

  // Preenche o formulário toda vez que a folha abre (como o useEffect do web).
  const openKey = visible ? task?.id ?? `new-${defaultDate}` : null;
  if (openKey !== lastOpened) {
    setLastOpened(openKey);
    if (visible) {
      setTitle(task?.title ?? "");
      setDescription(task?.description ?? "");
      setDate(task?.date ?? defaultDate);
      setTime(task?.time ?? null);
      setPriority(task?.priority ?? "medium");
      setRecurrence(task?.recurrence ?? EMPTY_RECURRENCE);
      const tag = parseTag(task?.category);
      setAttrId(tag?.attr.id ?? null);
      setAction(tag?.action ?? "habito");
      setShowRecurrence(!!task?.recurrence);
      setActiveTab("edit");
      setMoreOpen(!!task && (!!task.description || !!task.category));
    }
  }

  const handleSave = async () => {
    if (!title.trim() || !date) return;
    if (!task && !isPro && recurrence.type !== "never") {
      notifyInfo("Tarefas recorrentes são exclusivas do plano Pro");
      return;
    }
    if (!task && !isPro && countTasksCreatedThisWeek(tasks) >= FREE_LIMITS.tasksPerWeek) {
      notifyInfo(`Plano grátis permite apenas ${FREE_LIMITS.tasksPerWeek} tarefas por semana`);
      return;
    }
    // Sem a seção aberta numa tarefa nova, a recorrência não vale (o web zera ao remover).
    const finalRecurrence = !task && !showRecurrence ? null : recurrence.type !== "never" ? recurrence : null;

    if (timeInvalid) {
      notifyWarning("Horário inválido", "Use de 00:00 a 23:59.");
      return;
    }
    // Com horário, o app avisa na hora marcada: pede a permissão de notificação se ainda faltar.
    if (time && remindersSupported() && !(await askReminderPermission())) {
      notifyInfo("Notificações bloqueadas", "A tarefa será salva, mas sem aviso no horário.");
    }

    setSaving(true);
    const { error } = await saveTask({ id: task?.id, title, description, date, time, priority, recurrence: finalRecurrence, category: attrId ? formatTag(attrId, action) : null });
    setSaving(false);
    if (error) {
      notifyError("Erro ao salvar tarefa", error);
      return;
    }
    notifySuccess(task ? "Tarefa atualizada!" : "Tarefa criada!");
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={task ? "Editar Tarefa" : "Nova Tarefa"}>
      {task?.isRecurring ? (
        <Segmented
          kind="stamp"
          options={[
            { value: "edit", label: "Detalhes", icon: "information-circle-outline" },
            { value: "recurrence", label: "Recorrência", icon: "repeat" },
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />
      ) : null}

      {activeTab === "edit" ? (
        <>
          <Input label="Título *" placeholder="O que precisa ser feito?" value={title} onChangeText={setTitle} />
          <Marginalia>Data *</Marginalia>
          <DateStrip value={date} onChange={setDate} daysBefore={1} daysAfter={60} />
          <TimeField value={time} onChange={setTime} onInvalidChange={setTimeInvalid} />
          <Marginalia>Prioridade</Marginalia>
          <Segmented kind="stamp" options={PRIORITIES} value={priority} onChange={setPriority} />

          <Pressable
            onPress={() => setMoreOpen(v => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: moreOpen }}
            style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 }}
          >
            <Ionicons name={moreOpen ? "chevron-up" : "chevron-down"} size={18} color={theme.primaryInk} />
            <Txt variant="label" color={theme.primaryInk} style={{ fontFamily: fonts.bodySemi }}>
              {moreOpen ? "Menos opções" : "Mais opções (descrição, atributo, recorrência)"}
            </Txt>
          </Pressable>

          {moreOpen ? (
            <>
              <Input label="Descrição (opcional)" placeholder="Detalhes..." value={description} onChangeText={setDescription} multiline />
              <AttributePicker attrId={attrId} action={action} onAttr={setAttrId} onAction={setAction} priority={priority} />
            </>
          ) : null}

          {moreOpen && !task ? (
            <>
              {!isPro ? (
                <Button
                  label="Adicionar recorrência"
                  variant="ghost"
                  icon="lock-closed-outline"
                  onPress={() => notifyInfo("Tarefas recorrentes são exclusivas do plano Pro")}
                />
              ) : (
                <Button
                  label={showRecurrence ? "Remover recorrência" : "Adicionar recorrência"}
                  variant="ghost"
                  icon="repeat"
                  onPress={() => {
                    if (showRecurrence) setRecurrence(EMPTY_RECURRENCE);
                    setShowRecurrence(!showRecurrence);
                  }}
                />
              )}
              {showRecurrence ? <RecurrenceSection recurrence={recurrence} onChange={setRecurrence} /> : null}
            </>
          ) : null}
        </>
      ) : (
        <RecurrenceSection recurrence={recurrence} onChange={setRecurrence} />
      )}

      <Button label={task ? "Salvar alterações" : "Criar tarefa"} onPress={handleSave} loading={saving} disabled={!title.trim()} />
      {task ? <Button label="Excluir tarefa" icon="trash-outline" variant="ghost" onPress={() => onDelete(task)} /> : null}
    </Sheet>
  );
}
