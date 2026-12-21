import { Platform } from "react-native";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "./supabase";

// Fecha a janela de login quando o app é reaberto pelo link de retorno (necessário na web).
WebBrowser.maybeCompleteAuthSession();

export type OAuthProvider = "google";

const IS_DEMO = process.env.EXPO_PUBLIC_DEMO === "1";

// Entrar com Google pelo Supabase (fluxo PKCE no navegador do sistema).
// Pré-requisito no painel do Supabase: ativar o provedor e liberar a URL de retorno
// (ascend://auth-callback) em Authentication > URL Configuration.
export async function signInWithProvider(provider: OAuthProvider): Promise<{ error?: string }> {
  if (IS_DEMO) return { error: "No modo de demonstração não há login social." };

  // Web: a própria página vai ao Google e volta; o Supabase lê o código na URL (detectSessionInUrl).
  if (Platform.OS === "web") {
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.origin } });
    return error ? { error: error.message } : {};
  }

  const redirectTo = Linking.createURL("auth-callback");
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data?.url) return { error: error?.message ?? "Não foi possível iniciar o login." };

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") return {}; // o usuário fechou a janela: não é erro

  const url = new URL(result.url);
  const failure = url.searchParams.get("error_description") ?? url.searchParams.get("error");
  if (failure) return { error: failure };

  const code = url.searchParams.get("code");
  if (!code) return { error: "A resposta do login veio sem código. Tente de novo." };

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  return exchangeError ? { error: exchangeError.message } : {};
}
