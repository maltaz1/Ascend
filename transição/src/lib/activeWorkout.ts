// Treino em andamento guardado no aparelho: sobrevive a trocar de aba ou fechar o app.
import "expo-sqlite/localStorage/install";

const KEY = "ascend.workout.inProgress";
// Treino esquecido por mais de 12 horas não é retomado.
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

type Saved<T> = { userId: string; session: T };

export function loadActiveWorkout<T extends { startTime: number }>(userId: string | undefined): T | null {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Saved<T>;
    if (saved.userId !== userId || !saved.session) return null;
    if (Date.now() - saved.session.startTime > MAX_AGE_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    return saved.session;
  } catch {
    return null;
  }
}

export function clearActiveWorkout(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // sem armazenamento: nada a limpar
  }
}

export function saveActiveWorkout<T>(userId: string | undefined, session: T | null): void {
  try {
    if (!userId || !session) {
      localStorage.removeItem(KEY);
      return;
    }
    localStorage.setItem(KEY, JSON.stringify({ userId, session } satisfies Saved<T>));
  } catch {
    // sem espaço ou sem armazenamento: o treino segue só na memória
  }
}
