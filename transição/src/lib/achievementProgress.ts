// Quanto falta para cada conquista. Espelha as regras de store/achievements.ts (condition -> meta),
// só para exibição: quem desbloqueia de verdade continua sendo evaluateAchievements.
import type { AppData } from "@/store/types";
import { toYYYYMMDD } from "@/store/utils";

export type AchievementProgress = { value: number; goal: number; unit: string };

// Maior sequência de dias seguidos, até hoje, de qualquer hábito (mesma conta da conquista "Mestre dos Hábitos").
function bestHabitStreak(data: AppData): number {
  let best = 0;
  for (const habit of data.habits) {
    let streak = 0;
    for (let offset = 0; offset < 7; offset += 1) {
      const date = new Date();
      date.setDate(date.getDate() - offset);
      if (habit.completedDates.includes(toYYYYMMDD(date))) streak += 1;
      else break;
    }
    best = Math.max(best, streak);
  }
  return best;
}

export function achievementProgress(condition: string, data: AppData): AchievementProgress | null {
  const u = data.user;
  switch (condition) {
    case "tasks_1": return { value: u.totalTasksCompleted, goal: 1, unit: "tarefa" };
    case "tasks_10": return { value: u.totalTasksCompleted, goal: 10, unit: "tarefas" };
    case "tasks_50": return { value: u.totalTasksCompleted, goal: 50, unit: "tarefas" };
    case "tasks_100": return { value: u.totalTasksCompleted, goal: 100, unit: "tarefas" };
    case "goals_1": return { value: u.totalGoalsCompleted, goal: 1, unit: "meta" };
    case "goals_5": return { value: u.totalGoalsCompleted, goal: 5, unit: "metas" };
    case "streak_3": return { value: u.streak, goal: 3, unit: "dias" };
    case "streak_7": return { value: u.streak, goal: 7, unit: "dias" };
    case "streak_30": return { value: u.streak, goal: 30, unit: "dias" };
    case "level_5": return { value: u.level, goal: 5, unit: "nível" };
    case "level_10": return { value: u.level, goal: 10, unit: "nível" };
    case "habit_streak_7": return { value: bestHabitStreak(data), goal: 7, unit: "dias" };
    default: return null;
  }
}

/** Porcentagem de 0 a 1 (sem progresso conhecido, 0). */
export function achievementRatio(p: AchievementProgress | null): number {
  return p ? Math.max(0, Math.min(1, p.value / p.goal)) : 0;
}

/** Texto curto de quanto falta, ex.: "falta 1 dia", "faltam 42 tarefas". */
export function achievementRemaining(p: AchievementProgress): string {
  const left = Math.max(0, p.goal - p.value);
  const unit = p.unit === "nível" ? (left === 1 ? "nível" : "níveis") : left === 1 ? p.unit.replace(/s$/, "").replace(/^dia$/, "dia") : p.unit;
  return `${left === 1 ? "falta" : "faltam"} ${left} ${unit}`;
}
