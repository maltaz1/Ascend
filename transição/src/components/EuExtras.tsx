import { useMemo } from "react";
import { Share, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useStore } from "@/hooks/useStore";
import { notifyInfo } from "@/lib/notifications";
import { ATTRS, attrOf, inkOf, parseTag, taskAttrXP, type AttrId, type AttrStat } from "@/lib/attributes";
import { toYYYYMMDD } from "@/store/utils";
import type { AppData, Task } from "@/store/types";
import { Button, Card, HeroCard, ProgressBar, Txt } from "./ui";
import { Corv, type CorvPose } from "./Corv";
import { Columns } from "./responsive";
import { fonts, useTheme, withAlpha } from "@/theme";

type IconName = keyof typeof Ionicons.glyphMap;

// ---------------------------------------------------------------------------
// Dados da semana (segunda a domingo), tirados das tarefas e dos hábitos
// ---------------------------------------------------------------------------

type Day = { key: string; tasks: number; habits: number; xp: number };
type Week = { days: Day[]; tasks: number; habits: number; xp: number; byAttr: Record<AttrId, number>; activeDays: number };

function weekStart(offset: number) {
  const now = new Date();
  now.setHours(12, 0, 0, 0);
  now.setDate(now.getDate() - ((now.getDay() + 6) % 7) + offset * 7);
  return now;
}

// `upTo`: último dia (0 = segunda) que entra na conta; serve para comparar só até o mesmo dia da semana passada.
function buildWeek(data: AppData, offset: number, upTo = 6): Week {
  const start = weekStart(offset);
  const keys = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return toYYYYMMDD(d);
  });
  const byAttr = Object.fromEntries(ATTRS.map(a => [a.id, 0])) as Record<AttrId, number>;
  const days: Day[] = keys.map(key => ({ key, tasks: 0, habits: 0, xp: 0 }));
  const idx = new Map(keys.map((k, i) => [k, i]));

  for (const t of data.tasks) {
    const i = idx.get(t.date);
    if (i === undefined || i > upTo || !t.completed) continue;
    days[i].tasks += 1;
    const tag = parseTag(t.category);
    if (tag) {
      const xp = taskAttrXP(t);
      days[i].xp += xp;
      byAttr[tag.attr.id] += xp;
    }
  }
  for (const h of data.habits) {
    const tag = parseTag(h.category);
    for (const date of h.completedDates) {
      const i = idx.get(date);
      if (i === undefined || i > upTo) continue;
      days[i].habits += 1;
      if (tag) {
        days[i].xp += 16;
        byAttr[tag.attr.id] += 16;
      }
    }
  }
  return {
    days,
    tasks: days.reduce((s, d) => s + d.tasks, 0),
    habits: days.reduce((s, d) => s + d.habits, 0),
    xp: days.reduce((s, d) => s + d.xp, 0),
    byAttr,
    activeDays: days.filter(d => d.tasks + d.habits > 0).length,
  };
}

const WEEKDAY = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
const WEEKDAY_LONG = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];
const todayIndex = () => (new Date().getDay() + 6) % 7;

// Compara com a semana passada ATÉ O MESMO DIA. Quando está atrás, não pune: mostra só o que já foi feito.
function Delta({ now, before, unit }: { now: number; before: number; unit?: string }) {
  const theme = useTheme();
  const diff = now - before;
  const day = WEEKDAY_LONG[todayIndex()];
  if (before === 0 && now === 0) return <Txt variant="caption" muted>sem registro nesta semana nem na passada</Txt>;
  if (diff <= 0)
    return (
      <Txt variant="caption" muted>
        {now}
        {unit ?? ""} até {day}.
      </Txt>
    );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Ionicons name="arrow-up" size={12} color={theme.primaryInk} />
      <Txt variant="caption" color={theme.primaryInk} style={{ fontFamily: fonts.bodySemi }}>
        {diff}
        {unit ?? ""} a mais que na semana passada até {day}
      </Txt>
    </View>
  );
}

// ---------------------------------------------------------------------------
// 1. Resumo da semana
// ---------------------------------------------------------------------------

function WeekSummary({ stats, week, last }: { stats: AttrStat[]; week: Week; last: Week }) {
  const theme = useTheme();
  const best = [...ATTRS].sort((a, b) => week.byAttr[b.id] - week.byAttr[a.id])[0];
  const bestXp = week.byAttr[best.id];
  const maxDay = Math.max(1, ...week.days.map(d => d.tasks + d.habits));
  const todayKey = toYYYYMMDD(new Date());

  let pose: CorvPose = "bolso";
  let says = "Semana tranquila até aqui. Uma tarefa já muda o ritmo.";
  if (week.xp > last.xp && week.xp > 0) {
    pose = "joinha";
    says = `Você está acima da semana passada. ${bestXp > 0 ? `${best.name} puxou o ritmo.` : "Continue assim."}`;
  } else if (week.activeDays >= 4) {
    pose = "bolso";
    says = `${week.activeDays} dias ativos nesta semana. Constância é o que vira nível.`;
  } else if (week.xp === 0 && week.tasks + week.habits === 0) {
    pose = "caderno";
    says = "Nenhum registro ainda nesta semana. Planeje três tarefas e comece por uma.";
  } else if (last.xp > 0) {
    pose = "apontando";
    says = "No mesmo ponto da semana passada você tinha feito mais. Ainda dá tempo de virar.";
  }
  void stats;

  return (
    <Card style={{ gap: 18 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Txt variant="h2">Resumo da semana</Txt>
          <Txt variant="caption" muted>
            Segunda a domingo, comparado ao mesmo dia da semana passada
          </Txt>
        </View>
        <Corv pose={pose} size={60} />
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <SummaryStat icon="sparkles-outline" color={theme.primaryInk} value={`${week.xp}`} label="XP de atributo" />
        <SummaryStat icon="checkmark-circle-outline" color={theme.success} value={`${week.tasks}`} label={week.tasks === 1 ? "tarefa feita" : "tarefas feitas"} />
        <SummaryStat icon="flame-outline" color={theme.accent} value={`${week.habits}`} label={week.habits === 1 ? "hábito marcado" : "hábitos marcados"} />
      </View>

      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, height: 86 }}>
        {week.days.map((d, i) => {
          const total = d.tasks + d.habits;
          const h = total === 0 ? 4 : 10 + (total / maxDay) * 60;
          const today = d.key === todayKey;
          return (
            <View key={d.key} style={{ flex: 1, alignItems: "center", gap: 6 }}>
              <View style={{ width: "100%", maxWidth: 34, height: h, borderRadius: 8, backgroundColor: total === 0 ? theme.track : today ? theme.primary : withAlpha(theme.primary, 0.55) }} />
              <Txt variant="caption" color={today ? theme.ink : theme.inkMuted} style={{ fontFamily: today ? fonts.bodySemi : fonts.body }}>
                {WEEKDAY[i]}
              </Txt>
            </View>
          );
        })}
      </View>

      <View style={{ gap: 8 }}>
        <Delta now={week.xp} before={last.xp} unit=" XP" />
        {bestXp > 0 ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: best.color }} />
            <Txt variant="label">
              Atributo da semana: <Txt variant="label" color={inkOf(best, theme.mode)} style={{ fontFamily: fonts.bodySemi }}>{best.name}</Txt> ({bestXp} XP)
            </Txt>
          </View>
        ) : null}
      </View>

      <View style={{ padding: 12, borderRadius: 14, backgroundColor: theme.raised }}>
        <Txt variant="label">“{says}”</Txt>
      </View>
    </Card>
  );
}

function SummaryStat({ icon, color, value, label }: { icon: IconName; color: string; value: string; label: string }) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, gap: 8, padding: 12, borderRadius: 16, backgroundColor: theme.raised }}>
      <Ionicons name={icon} size={17} color={color} />
      <View>
        <Txt style={{ fontFamily: fonts.display, fontSize: 22, letterSpacing: -0.5 }}>{value}</Txt>
        <Txt variant="caption" muted>
          {label}
        </Txt>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// 2. Missões da semana (mostram o progresso; não dão XP à parte)
// ---------------------------------------------------------------------------

type Mission = { icon: IconName; title: string; detail: string; value: number; goal: number; color: string };

function buildMissions(stats: AttrStat[], week: Week, data: AppData): Mission[] {
  const weakest = [...stats].sort((a, b) => a.xp - b.xp)[0].attr;
  const highDone = data.tasks.filter(t => t.completed && t.priority === "high" && week.days.some(d => d.key === t.date)).length;
  return [
    {
      icon: "flash-outline",
      title: `Cuidar de ${weakest.name}`,
      detail: `Conclua 3 tarefas ou hábitos com a etiqueta ${weakest.name}. É o seu atributo mais fraco.`,
      value: Math.floor(week.byAttr[weakest.id] / 8),
      goal: 3,
      color: weakest.color,
    },
    {
      icon: "calendar-outline",
      title: "Cinco dias ativos",
      detail: "Marque pelo menos uma tarefa ou hábito em 5 dias diferentes.",
      value: week.activeDays,
      goal: 5,
      color: "#8b5cf6",
    },
    {
      icon: "alert-circle-outline",
      title: "Enfrentar o difícil",
      detail: "Conclua 2 tarefas de prioridade alta.",
      value: highDone,
      goal: 2,
      color: "#f59e0b",
    },
  ];
}

// Bloco logo abaixo do nível: é o único que diz qual é o próximo passo.
export function WeeklyFocus({ stats, onCreate }: { stats: AttrStat[]; onCreate: () => void }) {
  const data = useStore();
  const week = useMemo(() => buildWeek(data, 0), [data]);
  const missions = useMemo(() => buildMissions(stats, week, data), [stats, week, data]);
  return <WeeklyMissions missions={missions} onCreate={onCreate} />;
}

function WeeklyMissions({ missions, onCreate }: { missions: Mission[]; onCreate: () => void }) {
  const theme = useTheme();
  const done = missions.filter(m => m.value >= m.goal).length;
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Txt variant="h2">Foco da semana</Txt>
          <Txt variant="caption" muted>
            Renovam toda segunda-feira
          </Txt>
        </View>
        <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: done === missions.length ? theme.primarySolid : theme.primarySoft }}>
          <Txt variant="caption" color={done === missions.length ? "#fff" : theme.primaryInk} style={{ fontFamily: fonts.bodySemi }}>
            {done}/{missions.length}
          </Txt>
        </View>
      </View>
      {missions.map(m => {
        const complete = m.value >= m.goal;
        return (
          <View key={m.title} style={{ flexDirection: "row", gap: 12, paddingVertical: 4, paddingRight: 4 }}>
            <View style={{ width: 3, borderRadius: 2, backgroundColor: complete ? theme.success : m.color, opacity: complete ? 1 : 0.85 }} />
            <View style={{ flex: 1, gap: 7 }}>
              <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                <Txt variant="bodyStrong" style={{ flex: 1 }}>
                  {m.title}
                </Txt>
                {complete ? (
                  <Ionicons name="checkmark" size={16} color={theme.success} />
                ) : (
                  <Txt style={{ fontFamily: fonts.display, fontSize: 17 }} color={m.color}>
                    {Math.min(m.value, m.goal)}
                    <Txt variant="caption" muted>
                      /{m.goal}
                    </Txt>
                  </Txt>
                )}
              </View>
              <ProgressBar percent={(Math.min(m.value, m.goal) / m.goal) * 100} color={m.color} height={6} />
              <Txt variant="caption" muted>
                {complete ? "Missão cumprida." : m.detail}
              </Txt>
            </View>
          </View>
        );
      })}
      <Button label="Criar tarefa para o foco" icon="add" variant="soft" compact onPress={onCreate} />
    </Card>
  );
}

// ---------------------------------------------------------------------------
// 3. Classe e carteirinha
// ---------------------------------------------------------------------------

const CLASS_OF: Record<AttrId, string> = {
  forca: "Guerreiro",
  espirito: "Monge",
  mente: "Estudioso",
  riqueza: "Mercador",
  disciplina: "Samurai",
  vitalidade: "Druida",
};
const EPITHET: Record<AttrId, string> = {
  forca: "Forte",
  espirito: "Sereno",
  mente: "Sábio",
  riqueza: "Próspero",
  disciplina: "Disciplinado",
  vitalidade: "Vital",
};

function playerClass(stats: AttrStat[]) {
  const sorted = [...stats].sort((a, b) => b.xp - a.xp);
  if (sorted[0].xp === 0) return { name: "Aprendiz", sub: "Sua classe aparece quando você concluir tarefas com atributo.", attr: null as AttrId | null };
  const second = sorted[1].xp > 0 ? sorted[1].attr.id : null;
  return {
    name: CLASS_OF[sorted[0].attr.id],
    sub: second ? `${EPITHET[second]} por escolha` : "Foco total em um caminho",
    attr: sorted[0].attr.id,
  };
}

function IdentityCard({ stats, user }: { stats: AttrStat[]; user: AppData["user"] }) {
  const theme = useTheme();
  const cls = playerClass(stats);
  const main = attrOf(cls.attr);
  const accent = main?.color ?? theme.primary;
  const name = user.name?.split(" ")[0] || "Você";
  const maxXp = Math.max(1, ...stats.map(s => s.xp));

  const share = async () => {
    const text = `${name}, ${cls.name} nível ${user.level} no Ascend. ${user.streak} dias seguidos. ${stats
      .filter(s => s.xp > 0)
      .sort((a, b) => b.xp - a.xp)
      .slice(0, 3)
      .map(s => `${s.attr.name} nv ${s.level}`)
      .join(", ")}.`;
    try {
      await Share.share({ message: text });
    } catch {
      notifyInfo("Compartilhar não está disponível aqui", "Abra o app no celular para enviar a sua carteirinha.");
    }
  };

  return (
    <HeroCard style={{ gap: 18, borderColor: withAlpha(accent, 0.5) }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={{ width: 84, height: 84, borderRadius: 24, alignItems: "center", justifyContent: "flex-end", overflow: "hidden", backgroundColor: withAlpha(accent, 0.2) }}>
          <Corv pose="bolso" size={76} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Txt variant="caption" color={(main ? inkOf(main, theme.mode) : undefined) ?? theme.primaryInk} style={{ fontFamily: fonts.bodySemi }}>
            Nível {user.level} · {user.streak} dias seguidos
          </Txt>
          <Txt variant="display" style={{ fontSize: 28, letterSpacing: -0.8 }} numberOfLines={1}>
            {cls.name}
          </Txt>
          <Txt variant="label" muted numberOfLines={2}>
            {name}. {cls.sub}
          </Txt>
        </View>
      </View>

      <View style={{ gap: 9 }}>
        {stats.map(s => (
          <View key={s.attr.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Txt variant="caption" style={{ width: 78 }} color={inkOf(s.attr, theme.mode)}>
              {s.attr.name}
            </Txt>
            <View style={{ flex: 1 }}>
              <ProgressBar percent={(s.xp / maxXp) * 100} color={s.attr.color} height={6} />
            </View>
            <Txt variant="caption" muted style={{ width: 40, textAlign: "right", fontFamily: fonts.displaySemi }}>
              Nv {s.level}
            </Txt>
          </View>
        ))}
      </View>

      <Button label="Compartilhar carteirinha" icon="share-social-outline" variant="soft" onPress={share} />
    </HeroCard>
  );
}

// ---------------------------------------------------------------------------
// 4. Linha do tempo (marcos que já têm data)
// ---------------------------------------------------------------------------

type Moment = { date: string; icon: IconName; color: string; title: string; detail: string };

function longestRun(dates: string[]) {
  const set = new Set(dates);
  let best = 0;
  let bestEnd = "";
  for (const d of [...set].sort()) {
    const prev = new Date(`${d}T12:00:00`);
    prev.setDate(prev.getDate() - 1);
    if (set.has(toYYYYMMDD(prev))) continue;
    let len = 0;
    const cur = new Date(`${d}T12:00:00`);
    let end = d;
    while (set.has(toYYYYMMDD(cur))) {
      len += 1;
      end = toYYYYMMDD(cur);
      cur.setDate(cur.getDate() + 1);
    }
    if (len > best) {
      best = len;
      bestEnd = end;
    }
  }
  return { best, bestEnd };
}

function buildMoments(data: AppData, theme: ReturnType<typeof useTheme>): Moment[] {
  const out: Moment[] = [];
  for (const a of data.achievements) {
    if (a.unlockedAt) out.push({ date: a.unlockedAt.slice(0, 10), icon: "trophy-outline", color: theme.accent, title: `Conquista: ${a.title}`, detail: a.description });
  }
  for (const g of data.goals) {
    if (g.completedAt) out.push({ date: g.completedAt.slice(0, 10), icon: "flag-outline", color: theme.success, title: "Meta concluída", detail: g.title });
  }
  const done = data.tasks.filter(t => t.completed).sort((a, b) => a.date.localeCompare(b.date));
  [1, 10, 50, 100, 250, 500].forEach(n => {
    const t: Task | undefined = done[n - 1];
    if (t) out.push({ date: t.date, icon: "checkmark-done-outline", color: theme.primaryInk, title: n === 1 ? "Primeira tarefa concluída" : `${n} tarefas concluídas`, detail: t.title });
  });
  const sessions = [...data.workoutSessions].sort((a, b) => a.completedAt.localeCompare(b.completedAt));
  [1, 10, 25, 50, 100].forEach(n => {
    const s = sessions[n - 1];
    if (s) out.push({ date: s.completedAt.slice(0, 10), icon: "barbell-outline", color: "#ef4444", title: n === 1 ? "Primeiro treino registrado" : `${n} treinos registrados`, detail: s.workoutName });
  });
  for (const h of data.habits) {
    const { best, bestEnd } = longestRun(h.completedDates);
    if (best >= 3) out.push({ date: bestEnd, icon: "flame-outline", color: "#f59e0b", title: `${best} dias seguidos`, detail: h.title });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
}

function relative(date: string) {
  const days = Math.round((new Date(`${toYYYYMMDD(new Date())}T12:00:00`).getTime() - new Date(`${date}T12:00:00`).getTime()) / 86400000);
  if (days <= 0) return "hoje";
  if (days === 1) return "ontem";
  if (days < 7) return `há ${days} dias`;
  return new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
}

function Timeline({ moments }: { moments: Moment[] }) {
  const theme = useTheme();
  return (
    <Card style={{ gap: 14 }}>
      <View>
        <Txt variant="h2">Linha do tempo</Txt>
        <Txt variant="caption" muted>
          Seus marcos mais recentes
        </Txt>
      </View>
      {moments.length === 0 ? (
        <Txt variant="label" muted>
          Seus primeiros marcos aparecem aqui: conquistas, metas concluídas, treinos e sequências.
        </Txt>
      ) : (
        <View>
          {moments.map((m, i) => (
            <View key={`${m.date}-${m.title}-${m.detail}`} style={{ flexDirection: "row", gap: 14 }}>
              <View style={{ alignItems: "center", width: 20 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, marginTop: 4, backgroundColor: m.color }} />
                {i < moments.length - 1 ? <View style={{ flex: 1, width: 2, marginVertical: 4, backgroundColor: theme.border }} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: i < moments.length - 1 ? 16 : 0, gap: 2 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                  <Txt variant="bodyStrong" style={{ flex: 1 }}>
                    {m.title}
                  </Txt>
                  <Txt variant="caption" muted>
                    {relative(m.date)}
                  </Txt>
                </View>
                <Txt variant="caption" muted numberOfLines={2}>
                  {m.detail}
                </Txt>
              </View>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Conjunto: vai embaixo da árvore e dos atributos da aba Eu
// ---------------------------------------------------------------------------

export function EuExtras({ stats }: { stats: AttrStat[] }) {
  const theme = useTheme();
  const data = useStore();
  const week = useMemo(() => buildWeek(data, 0), [data]);
  // Semana passada só até o dia de hoje: dois dias não se comparam com sete.
  const last = useMemo(() => buildWeek(data, -1, todayIndex()), [data]);
  const moments = useMemo(() => buildMoments(data, theme), [data, theme]);

  return (
    <View style={{ gap: 20 }}>
      <Txt variant="h2" style={{ fontSize: 22 }}>
        Sua jornada
      </Txt>
      <Columns ratio={[1, 1]} gap={28}>
        <View style={{ gap: 16 }}>
          <WeekSummary stats={stats} week={week} last={last} />
          <Timeline moments={moments} />
        </View>
        <View style={{ gap: 16 }}>
          <IdentityCard stats={stats} user={data.user} />
        </View>
      </Columns>
    </View>
  );
}
