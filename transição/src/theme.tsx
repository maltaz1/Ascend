import "expo-sqlite/localStorage/install";
import { createContext, useContext, useState, type ReactNode } from "react";
import { Platform } from "react-native";

// Tokens de client/src/index.css do web.
// Escuro = "Ledger Noturno" (padrão do site), claro = "Caderno Diurno".
const dark = {
  mode: "dark" as "light" | "dark",
  primary: "#23885f",
  primaryPressed: "#1d7358",
  primaryForeground: "#ffffff",
  // Fundo sólido de botão com texto branco: 5,7:1 nos dois temas (o #23885f dá só 4,4:1).
  primarySolid: "#1d7358",
  dangerSolid: "#dc2626", // fundo de botão de perigo com texto branco (4,8:1)
  onScene: "#ffffff", // texto sobre a paisagem/ilustração, sempre branco, nos dois temas
  primarySoft: "rgba(35, 136, 95, 0.12)",
  primaryBorder: "rgba(35, 136, 95, 0.55)",
  primaryInk: "#6fd6ad",
  accent: "#9fe3c6",
  accentSoft: "rgba(159, 227, 198, 0.10)",
  accentBorder: "rgba(159, 227, 198, 0.55)",
  blue: "#1d7358",
  cyan: "#d3f3e5",
  pink: "#f08a70",
  orange: "#f2b134",
  // Paleta Menta: fundo quase preto, cartões um tom acima, verde menta em cor sólida.
  bg: "#0a0d0c",
  surface: "#151b19",
  surfaceAlt: "#101514",
  raised: "#1d2522", // linhas dentro de cartões
  border: "#27312d",
  field: "#1d2522",
  track: "#27312d", // trilho de anéis e barras
  hero: "#122620", // cartão de destaque (progresso, saldo, nível)
  heroBorder: "#23473a",
  ink: "#f2f8f5",
  inkMuted: "#9fb3ab",
  success: "#5fd0a3",
  danger: "#f87171", // vermelho só para perigo e erro (texto/ícone)
  warning: "#f2b134",
  shadow: "rgba(0, 0, 0, 0.32)", // --ledger-paper-shadow
  glowTop: "rgba(35, 136, 95, 0.13)",
  glowBottom: "rgba(159, 227, 198, 0.06)",
  overlay: "rgba(4, 7, 6, 0.5)",
};

const light: typeof dark = {
  ...dark,
  mode: "light",
  primarySoft: "rgba(35, 136, 95, 0.09)",
  primaryInk: "#1d7358",
  accent: "#1d7358",
  accentSoft: "rgba(29, 115, 88, 0.08)",
  accentBorder: "rgba(29, 115, 88, 0.5)",
  success: "#1d7358",
  warning: "#8a5a06", // texto sobre branco: 5,9:1
  cyan: "#1d7358",
  pink: "#b4472f",
  danger: "#b91c1c", // 6,5:1 sobre branco
  bg: "#f2f8f4",
  surface: "#ffffff",
  surfaceAlt: "#e9f2ec",
  raised: "#f6faf7",
  border: "#dcebe2",
  field: "#ffffff",
  track: "#dde9e2",
  hero: "#d9f0e5",
  heroBorder: "#b9dfcd",
  ink: "#17302a",
  inkMuted: "#4d665f",
  shadow: "rgba(23, 48, 42, 0.16)",
  glowTop: "rgba(35, 136, 95, 0.10)",
  glowBottom: "rgba(242, 177, 52, 0.07)",
  overlay: "rgba(23, 48, 42, 0.35)",
};

export type Theme = typeof dark;

// Medidas únicas: quatro raios nomeados e o alvo de toque mínimo (44 px).
export const radius = { sm: 12, md: 18, lg: 24, pill: 999 } as const;
export const touch = 44;

// Space Grotesk nos títulos, DM Sans no texto e monoespaçada nos valores — como no web.
export const fonts = {
  display: "SpaceGrotesk_700Bold",
  displaySemi: "SpaceGrotesk_600SemiBold",
  displayMedium: "SpaceGrotesk_500Medium",
  body: "DMSans_400Regular",
  bodyMedium: "DMSans_500Medium",
  bodySemi: "DMSans_600SemiBold",
  bodyBold: "DMSans_700Bold",
  mono: Platform.select({ ios: "Menlo", android: "monospace", default: "ui-monospace, Menlo, Consolas, monospace" }),
};

// Paleta de gráficos do web (--chart-1..5).
export const chartColors = ["#23885f", "#f2b134", "#5fd0a3", "#e06a50", "#9fe3c6"];

type ThemeState = { theme: Theme; toggleTheme: () => void };

const ThemeContext = createContext<ThemeState>({ theme: dark, toggleTheme: () => {} });

// Mesma chave "theme" do ThemeContext do web.
function readStoredMode(): "light" | "dark" {
  try {
    return localStorage.getItem("theme") === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<"light" | "dark">(readStoredMode);
  const toggleTheme = () => {
    const next = mode === "dark" ? "light" : "dark";
    setMode(next);
    try {
      localStorage.setItem("theme", next);
    } catch {
      // sem armazenamento: só muda nesta sessão
    }
  };
  return (
    <ThemeContext.Provider value={{ theme: mode === "dark" ? dark : light, toggleTheme }}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  return useContext(ThemeContext).theme;
}

export function useThemeToggle(): () => void {
  return useContext(ThemeContext).toggleTheme;
}

// Cores roxas salvas antes da paleta Menta (e pelo site) viram o tom equivalente.
// As demais cores escolhidas pela pessoa ficam como estão.
const LEGACY: Record<string, string> = {
  "#8b5cf6": "#23885f",
  "#7c3aed": "#1d7358",
  "#6d28d9": "#155a44",
  "#a78bfa": "#5fd0a3",
  "#c4b5fd": "#9fe3c6",
  "#ddd6fe": "#2f8f83",
  "#c084fc": "#e06a50",
  "#9333ea": "#b4472f",
};
export function fromLegacy(color: string): string {
  return LEGACY[color.toLowerCase()] ?? color;
}

// O web grava cores de hábitos/metas como "var(--accent)" ou hex.
export function resolveColor(color: string | undefined, theme: Theme): string {
  if (!color) return theme.primary;
  const match = color.match(/^var\(--([\w-]+)\)$/);
  if (!match) return fromLegacy(color);
  switch (match[1]) {
    case "accent":
    case "chart-2":
      return theme.accent;
    case "chart-3":
      return theme.success;
    case "chart-5":
      return theme.pink;
    default:
      return theme.primary;
  }
}

// Mistura uma cor hex com transparência.
export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  return `#${clean}${Math.round(alpha * 255)
    .toString(16)
    .padStart(2, "0")}`;
}
