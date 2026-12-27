/**
 * Tipos para compromissos e anotações do calendário
 * Estrutura escalável para gerenciar eventos e notas por dia
 */

export interface Appointment {
  id: string;
  userId: string;
  title: string;
  description?: string;
  startTime: string; // ISO 8601 format: "HH:mm"
  endTime: string;   // ISO 8601 format: "HH:mm"
  date: string;      // ISO 8601 format: "YYYY-MM-DD"
  category?: string;
  color: string;     // Hex color code (e.g., "#9fe3c6")
  createdAt: string;
}

export interface CalendarNote {
  id: string;
  userId: string;
  content: string;
  date: string;      // ISO 8601 format: "YYYY-MM-DD"
  createdAt: string;
}

export interface AppointmentFormData {
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  date: string;
  category?: string;
  color: string;
}

export interface CalendarNoteFormData {
  content: string;
  date: string;
}

// Cores predefinidas para categorias
export const APPOINTMENT_COLORS = [
  { name: "Laranja", value: "#9fe3c6" },
  { name: "Vermelho", value: "#155a44" },
  { name: "Verde", value: "#5fd0a3" },
  { name: "Azul", value: "#1d7358" },
  { name: "Roxo", value: "#3fae9a" },
  { name: "Rosa", value: "#e06a50" },
  { name: "Cyan", value: "#d3f3e5" },
  { name: "Amarelo", value: "#fde68a" },
] as const;

export const APPOINTMENT_CATEGORIES = [
  "💼 Trabalho",
  "👤 Pessoal",
  "🩺 Saúde",
  "📚 Educação",
  "🎈 Lazer",
  "📌 Outro",
] as const;
