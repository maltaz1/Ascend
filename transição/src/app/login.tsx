import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, Switch, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { supabase, takeAuthError } from "@/lib/supabase";
import { signInWithProvider, type OAuthProvider } from "@/lib/oauth";
import { notifyError, notifySuccess, notifyWarning } from "@/lib/notifications";
import { Button, Input, Screen, Segmented, Txt } from "@/components/ui";
import { Glass } from "@/components/Glass";
import { Landscape } from "@/components/Landscape";
import { Logo } from "@/components/Brand";
import { useTheme } from "@/theme";
import { useLayout } from "@/components/responsive";

// Site web: usado nos links de termos e nos e-mails de confirmação/recuperação.
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL;

type Mode = "login" | "signup";

// Mesmas regras de client/src/pages/Login.tsx.
export default function LoginScreen() {
  const theme = useTheme();
  const layout = useLayout();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [social, setSocial] = useState<OAuthProvider | null>(null);

  // Web: o Google/Supabase voltam para a página com o erro na URL (?error=… ou #error=…).
  // Mostra uma mensagem em português e limpa a URL.
  useEffect(() => {
    const failure = takeAuthError();
    if (!failure) return;
    const { code, detail } = failure;
    const message = code === "access_denied" ? "Você cancelou o login com o Google." : "Não foi possível entrar com o Google. Tente de novo em instantes.";
    notifyError("Não foi possível entrar", detail && code !== "access_denied" ? `${message} (${detail})` : message);
    if (Platform.OS === "web") window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const handleLogin = async () => {
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });

    if (error) {
      notifyError(error.message);
      setLoading(false);
      return;
    }

    if (!data.user.email_confirmed_at) {
      await supabase.auth.signOut();
      notifyWarning("Você precisa confirmar seu e-mail antes de entrar.");
    }
    // Com sessão válida o layout raiz troca para as abas sozinho.
    setLoading(false);
  };

  const handleSignup = async () => {
    if (!acceptTerms) {
      notifyWarning("Você precisa aceitar os Termos de Uso e a Política de Privacidade para criar uma conta.");
      return;
    }
    const strongPassword = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d).{8,}$/;
    if (!strongPassword.test(password)) {
      notifyError("Senha inválida", "Use pelo menos 8 caracteres, 1 letra maiúscula, 1 minúscula e 1 número.");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { name }, emailRedirectTo: WEB_URL },
    });
    setLoading(false);

    if (error) {
      notifyError(error.message);
      return;
    }
    notifySuccess("Enviamos um e-mail de confirmação. Verifique sua caixa de entrada.");
    setMode("login");
  };

  const handleSocial = async (provider: OAuthProvider) => {
    if (mode === "signup" && !acceptTerms) {
      notifyWarning("Você precisa aceitar os Termos de Uso e a Política de Privacidade para criar uma conta.");
      return;
    }
    setSocial(provider);
    const { error } = await signInWithProvider(provider);
    setSocial(null);
    // Com sessão válida o layout raiz troca para as abas sozinho.
    if (error) notifyError("Não foi possível entrar", error);
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      notifyWarning("Digite seu e-mail primeiro.");
      return;
    }
    setLoading(true);
    // A troca de senha acontece na página /reset-password do site.
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: WEB_URL ? `${WEB_URL}/reset-password` : undefined,
    });
    setLoading(false);
    if (error) notifyError(error.message);
    else notifySuccess("E-mail de recuperação enviado!");
  };

  const openWeb = (path: string) => {
    if (WEB_URL) void Linking.openURL(`${WEB_URL}${path}`);
  };

  return (
    <Screen banner={{ height: layout.wide ? Math.max(layout.height, 720) : 640, node: <Landscape art={layout.wide ? "wide" : "retrato"} position="top" dim={0.06} fadeTo={theme.bg} /> }}>
      <View style={{ alignItems: "center", marginTop: 40, marginBottom: 12, gap: 14 }}>
        <Logo size={88} wordmark={false} />
        <Logo size={34} wordmark />
        <Txt color="#e6defc" style={{ textAlign: "center", textShadowColor: "rgba(0,0,0,0.35)", textShadowRadius: 8 }}>
          Produtividade gamificada.{"\n"}Sua rotina, um nível de cada vez.
        </Txt>
      </View>

      <Glass style={{ gap: 14, padding: 18, borderRadius: 28, marginTop: 90, width: "100%", maxWidth: 440, alignSelf: "center", backgroundColor: "rgba(15,13,24,0.6)" }}>
        <Segmented
          options={[
            { value: "login", label: "Entrar" },
            { value: "signup", label: "Criar conta" },
          ]}
          value={mode}
          onChange={setMode}
        />

        <View style={{ gap: 10 }}>
          <SocialButton label={mode === "login" ? "Entrar com Google" : "Criar conta com Google"} loading={social === "google"} disabled={loading || social !== null} onPress={() => void handleSocial("google")} />
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: theme.border }} />
          <Txt variant="caption" muted>
            ou use seu e-mail
          </Txt>
          <View style={{ flex: 1, height: 1, backgroundColor: theme.border }} />
        </View>

        {mode === "signup" && <Input blockAutofill label="Nome" placeholder="Seu nome" value={name} onChangeText={setName} autoComplete="name" />}
        <Input
          blockAutofill
          label="E-mail"
          placeholder="seu@email.com"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        <Input
          blockAutofill
          label="Senha"
          placeholder="••••••••"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={mode === "login" ? "current-password" : "new-password"}
        />

        {mode === "signup" && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Switch value={acceptTerms} onValueChange={setAcceptTerms} trackColor={{ false: theme.inkMuted, true: theme.primary }} thumbColor="#fff" {...({ activeThumbColor: "#fff" } as object)} />
            <Txt variant="label" muted style={{ flex: 1 }}>
              Aceito os{" "}
              <Txt variant="label" color={theme.primary} onPress={() => openWeb("/terms")}>
                Termos de Uso
              </Txt>{" "}
              e a{" "}
              <Txt variant="label" color={theme.primary} onPress={() => openWeb("/privacy")}>
                Política de Privacidade
              </Txt>
            </Txt>
          </View>
        )}

        <Button
          label={mode === "login" ? "Entrar" : "Criar conta"}
          onPress={mode === "login" ? handleLogin : handleSignup}
          loading={loading}
        />

        {mode === "login" && (
          <Pressable onPress={handleForgotPassword} style={{ alignItems: "center", paddingVertical: 4 }}>
            <Txt variant="label" color={theme.primary}>
              Esqueci a senha
            </Txt>
          </Pressable>
        )}
      </Glass>
    </Screen>
  );
}

// Botão grande de login social em vidro azul (GlassView no iOS 26, vidro imitado no Android e na web),
// com o "G" colorido num disco branco para manter as cores da marca legíveis.
function SocialButton({ label, loading, disabled, onPress }: { label: string; loading: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Glass tint="#4285F4" interactive refract style={{ height: 54, borderRadius: 16, overflow: "hidden", opacity: disabled && !loading ? 0.6 : 1 }}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, transform: [{ scale: pressed ? 0.98 : 1 }] })}
      >
        {loading ? (
          <ActivityIndicator size="small" color="#ffffff" />
        ) : (
          <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" }}>
            <GoogleG size={19} />
          </View>
        )}
        <Txt style={{ fontSize: 16, fontWeight: "700" }} color="#ffffff">
          {label}
        </Txt>
      </Pressable>
    </Glass>
  );
}

// "G" oficial do Google nas quatro cores.
function GoogleG({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path fill="#4285F4" d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z" />
      <Path fill="#34A853" d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z" />
      <Path fill="#FBBC05" d="M11.69 28.18C11.25 26.86 11 25.45 11 24s.25-2.86.69-4.18v-5.7H4.34C2.85 17.09 2 20.45 2 24c0 3.55.85 6.91 2.34 9.88l7.35-5.7z" />
      <Path fill="#EA4335" d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z" />
    </Svg>
  );
}
