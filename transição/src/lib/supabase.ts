// Instala um localStorage síncrono (SQLite) — o store e a sessão do Supabase dependem dele.
import "expo-sqlite/localStorage/install";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";
import { logger } from "./logger";

// Importado direto (e não de @/demo) para não criar ciclo com o store.
const IS_DEMO = process.env.EXPO_PUBLIC_DEMO === "1";

// No Expo só variáveis EXPO_PUBLIC_ lidas com ponto são embutidas no app.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? (IS_DEMO ? "https://demo.supabase.co" : undefined);
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? (IS_DEMO ? "demo" : undefined);

if (!supabaseUrl) throw new Error("EXPO_PUBLIC_SUPABASE_URL não configurada");
if (!supabaseAnonKey) throw new Error("EXPO_PUBLIC_SUPABASE_ANON_KEY não configurada");

// No modo demo nenhuma requisição sai do aparelho (ver src/demo.ts).
const demoFetch: typeof fetch = async () =>
  new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });

export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  global: IS_DEMO ? { fetch: demoFetch } : undefined,
  auth: {
    storage: localStorage,
    persistSession: true,
    // No Android/iOS não há URL para ler a sessão; na web o login com Google volta com ?code= na URL.
    detectSessionInUrl: Platform.OS === "web",
    autoRefreshToken: true,
  },
});

// Web: o Google/Supabase voltam com o erro na URL (?error=… ou #error=…). O roteador troca a URL
// para /login logo em seguida, então o erro é guardado aqui, no carregamento, para a tela de login mostrar.
let pendingAuthError: { code: string; detail: string } | null = null;
if (Platform.OS === "web" && typeof window !== "undefined") {
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const code = query.get("error") ?? hash.get("error");
  if (code) {
    pendingAuthError = { code, detail: query.get("error_description") ?? hash.get("error_description") ?? "" };
  }
}

/** Entrega (uma vez) o erro de login que veio na URL, se houver. */
export function takeAuthError() {
  const error = pendingAuthError;
  pendingAuthError = null;
  return error;
}

// Só renova o token enquanto o app está em primeiro plano.
AppState.addEventListener("change", state => {
  if (state === "active") {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});

if (__DEV__) {
  logger.info("supabase", "Supabase client initialized");
}
