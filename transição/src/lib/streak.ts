import type { Habit, Task } from "@/store/types";
import { toYYYYMMDD } from "@/store/utils";

type StreakTask = Pick<Task, "completed" | "date">;
type StreakHabit = Pick<Habit, "completedDates">;

function hasActivity(tasks: StreakTask[], habits: StreakHabit[], dateKey: string): boolean {
  return tasks.some(task => task.completed && task.date === dateKey) || habits.some(habit => habit.completedDates?.includes(dateKey));
}

/** Hoje já tem pelo menos uma tarefa ou hábito concluído (ou seja, já conta para a sequência)? */
export function isTodayCounted(tasks: StreakTask[], habits: StreakHabit[], referenceDate = new Date()): boolean {
  return hasActivity(tasks, habits, toYYYYMMDD(referenceDate));
}

/**
 * Conta os dias consecutivos com pelo menos uma tarefa ou hábito concluído,
 * limitando a busca aos últimos 365 dias. Se hoje ainda não tem nada concluído,
 * a conta começa em ontem (a sequência só se perde quando o dia termina sem nada),
 * em vez de zerar toda manhã.
 */
export function getGlobalStreak(
  tasks: StreakTask[],
  habits: StreakHabit[],
  referenceDate = new Date(),
): number {
  let streak = 0;

  const start = isTodayCounted(tasks, habits, referenceDate) ? 0 : 1;

  for (let offset = start; offset < 365; offset += 1) {
    const date = new Date(referenceDate);
    date.setDate(date.getDate() - offset);
    const dateKey = toYYYYMMDD(date);
    if (!hasActivity(tasks, habits, dateKey)) break;
    streak += 1;
  }

  return streak;
}
