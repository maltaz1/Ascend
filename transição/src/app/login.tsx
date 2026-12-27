import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Switch, TextInput, View, type TextInputProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import Svg, { Path } from "react-native-svg";
import { supabase, takeAuthError } from "@/lib/supabase";
import { signInWithProvider, type OAuthProvider } from "@/lib/oauth";
import { translateAuthError, type AuthFieldError } from "@/lib/authErrors";
import { notifyError, notifySuccess } from "@/lib/notifications";
import { Button, Txt } from "@/components/ui";
import { Landscape } from "@/components/Landscape";
import { Logo } from "@/components/Brand";
import { fonts } from "@/theme";
import { useLayout } from "@/components/responsive";

// Site web: usado nos links de termos e nos e-mails de confirmação/recuperação.
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL;

type Mode = "login" | "signup";

// O login é sempre no visual noturno, nos dois temas: o fundo é a paisagem escura e o cartão é escuro.
const NIGHT = {
  bg: "#0a0d0c",
  card: "#151b19",
  border: "#52655e", // moldura dos campos (contraste >= 3:1 sobre o cartão)
  ink: "#f2f8f5",
  muted: "#9fb3ab",
  primary: "#23885f",
  primaryInk: "#6fd6ad",
  danger: "#f87171",
  success: "#5fd0a3",
};

const PASSWORD_RULES = [
  { label: "8 caracteres ou mais", test: (v: string) => v.length >= 8 },
  { label: "1 letra maiúscula", test: (v: string) => /[A-Z]/.test(v) },
  { label: "1 letra minúscula", test: (v: string) => /[a-z]/.test(v) },
  { label: "1 número", test: (v: string) => /\d/.test(v) },
];

// Mesmas regras de client/src/pages/Login.tsx.
export default function LoginScreen() {
  const layout = useLayout();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [social, setSocial] = useState<OAuthProvider | null>(null);
  const [errors, setErrors] = useState<{ email?: string; password?: string; terms?: string; form?: string }>({});

  const showError = (e: AuthFieldError) => setErrors({ [e.field]: e.message });
  const changeMode = (next: Mode) => {
    setMode(next);
    setErrors({});
  };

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
    const next: typeof errors = {};
    if (!email.trim()) next.email = "Digite seu e-mail.";
    if (!password) next.password = "Digite sua senha.";
    if (next.email || next.password) {
      setErrors(next);
      return;
    }
    setErrors({});
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });

    if (error) {
      showError(translateAuthError(error.message, "login"));
      setLoading(false);
      return;
    }

    if (!data.user.email_confirmed_at) {
      await supabase.auth.signOut();
      showError({ field: "form", message: "Você precisa confirmar seu e-mail antes de entrar." });
    }
    // Com sessão válida o layout raiz troca para as abas sozinho.
    setLoading(false);
  };

  const handleSignup = async () => {
    const next: typeof errors = {};
    if (!email.trim()) next.email = "Digite seu e-mail.";
    const strongPassword = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d).{8,}$/;
    if (!strongPassword.test(password)) next.password = "A senha ainda não cumpre todas as regras abaixo.";
    if (!acceptTerms) next.terms = "Aceite os Termos de Uso e a Política de Privacidade para criar a conta.";
    if (next.email || next.password || next.terms) {
      setErrors(next);
      return;
    }
    setErrors({});

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { name }, emailRedirectTo: WEB_URL },
    });
    setLoading(false);

    if (error) {
      showError(translateAuthError(error.message, "signup"));
      return;
    }
    notifySuccess("Enviamos um e-mail de confirmação. Verifique sua caixa de entrada.");
    changeMode("login");
  };

  const handleSocial = async (provider: OAuthProvider) => {
    if (mode === "signup" && !acceptTerms) {
      setErrors({ terms: "Aceite os Termos de Uso e a Política de Privacidade para criar a conta." });
      return;
    }
    setErrors({});
    setSocial(provider);
    const { error } = await signInWithProvider(provider);
    setSocial(null);
    // Com sessão válida o layout raiz troca para as abas sozinho.
    if (error) notifyError("Não foi possível entrar", error);
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setErrors({ email: "Digite seu e-mail para receber o link de recuperação." });
      return;
    }
    setErrors({});
    setLoading(true);
    // A troca de senha acontece na página /reset-password do site.
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: WEB_URL ? `${WEB_URL}/reset-password` : undefined,
    });
    setLoading(false);
    if (error) showError(translateAuthError(error.message, "recover"));
    else notifySuccess("E-mail de recuperação enviado!");
  };

  const openWeb = (path: string) => {
    if (WEB_URL) void Linking.openURL(`${WEB_URL}${path}`);
  };

  const bannerHeight = layout.wide ? Math.max(layout.height, 720) : 460;

  return (
    <View style={{ flex: 1, backgroundColor: NIGHT.bg }}>
      <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: bannerHeight }}>
        <Landscape art={layout.wide ? "wide" : "retrato"} position="top" dim={0.06} fadeTo={NIGHT.bg} />
      </View>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={{ alignItems: "center", paddingHorizontal: 16, paddingTop: 20, paddingBottom: 32, gap: 18 }} keyboardShouldPersistTaps="handled">
            <View style={{ alignItems: "center", gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Logo size={44} wordmark={false} />
                <Txt style={{ fontFamily: fonts.display, fontSize: 26, letterSpacing: 2.4, textShadowColor: "rgba(0,0,0,0.35)", textShadowRadius: 8 }} color="#ffffff">
                  ASCEND
                </Txt>
              </View>
              <Txt color="#e3f6ee" style={{ textAlign: "center", textShadowColor: "rgba(0,0,0,0.35)", textShadowRadius: 8 }}>
                Sua rotina, um nível de cada vez.
              </Txt>
            </View>

            <View
              style={{
                gap: 12,
                padding: 16,
                borderRadius: 28,
                width: "100%",
                maxWidth: 440,
                backgroundColor: "rgba(21, 27, 25,0.94)",
                borderWidth: 1,
                borderColor: "#27312d",
              }}
            >
              <NightTabs
                value={mode}
                onChange={changeMode}
                options={[
                  { value: "login", label: "Entrar" },
                  { value: "signup", label: "Criar conta" },
                ]}
              />

              <SocialButton label={mode === "login" ? "Entrar com Google" : "Criar conta com Google"} loading={social === "google"} disabled={loading || social !== null} onPress={() => void handleSocial("google")} />

              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ flex: 1, height: 1, backgroundColor: "#2f3c37" }} />
                <Txt variant="caption" color={NIGHT.muted}>
                  ou use seu e-mail
                </Txt>
                <View style={{ flex: 1, height: 1, backgroundColor: "#2f3c37" }} />
              </View>

              {mode === "signup" && <NightField label="Nome" placeholder="Seu nome" value={name} onChangeText={setName} autoComplete="name" />}
              <NightField
                label="E-mail"
                placeholder="seu@email.com"
                value={email}
                onChangeText={v => {
                  setEmail(v);
                  if (errors.email) setErrors(e => ({ ...e, email: undefined }));
                }}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                error={errors.email}
              />
              <NightField
                label="Senha"
                placeholder="Sua senha"
                value={password}
                onChangeText={v => {
                  setPassword(v);
                  if (errors.password) setErrors(e => ({ ...e, password: undefined }));
                }}
                secureTextEntry={!showPassword}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                error={errors.password}
                right={
                  <Pressable
                    onPress={() => setShowPassword(v => !v)}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? "Esconder senha" : "Mostrar senha"}
                    style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -8 }}
                  >
                    <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color={NIGHT.muted} />
                  </Pressable>
                }
              />

              {mode === "signup" && (
                <View style={{ gap: 4 }}>
                  {PASSWORD_RULES.map(rule => {
                    const ok = rule.test(password);
                    return (
                      <View key={rule.label} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Ionicons name={ok ? "checkmark-circle" : "ellipse-outline"} size={14} color={ok ? NIGHT.success : NIGHT.muted} />
                        <Txt variant="caption" color={ok ? NIGHT.ink : NIGHT.muted}>
                          {rule.label}
                        </Txt>
                      </View>
                    );
                  })}
                </View>
              )}

              {mode === "signup" && (
                <View style={{ gap: 6 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Switch
                      value={acceptTerms}
                      onValueChange={v => {
                        setAcceptTerms(v);
                        if (errors.terms) setErrors(e => ({ ...e, terms: undefined }));
                      }}
                      trackColor={{ false: "#52655e", true: NIGHT.primary }}
                      thumbColor="#fff"
                      {...({ activeThumbColor: "#fff" } as object)}
                    />
                    <Txt variant="label" color={NIGHT.muted} style={{ flex: 1 }}>
                      Aceito os{" "}
                      <Txt variant="label" color={NIGHT.primaryInk} onPress={() => openWeb("/terms")}>
                        Termos de Uso
                      </Txt>{" "}
                      e a{" "}
                      <Txt variant="label" color={NIGHT.primaryInk} onPress={() => openWeb("/privacy")}>
                        Política de Privacidade
                      </Txt>
                    </Txt>
                  </View>
                  {errors.terms ? <FieldError text={errors.terms} /> : null}
                </View>
              )}

              {errors.form ? <FieldError text={errors.form} /> : null}

              <Button label={mode === "login" ? "Entrar" : "Criar conta"} onPress={mode === "login" ? handleLogin : handleSignup} loading={loading} />

              {mode === "login" && (
                <Pressable onPress={handleForgotPassword} accessibilityRole="button" style={{ alignItems: "center", justifyContent: "center", minHeight: 44 }}>
                  <Txt variant="label" color={NIGHT.primaryInk}>
                    Esqueci a senha
                  </Txt>
                </Pressable>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function FieldError({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 6, alignItems: "flex-start" }} accessibilityRole="alert">
      <Ionicons name="alert-circle" size={15} color={NIGHT.danger} style={{ marginTop: 1 }} />
      <Txt variant="caption" color={NIGHT.danger} style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );
}

// Abas Entrar / Criar conta no visual noturno.
function NightTabs({ options, value, onChange }: { options: { value: Mode; label: string }[]; value: Mode; onChange: (v: Mode) => void }) {
  return (
    <View style={{ flexDirection: "row", backgroundColor: "#101514", borderRadius: 24, padding: 4 }}>
      {options.map(option => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{ flex: 1, minHeight: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: active ? "#1d7358" : "transparent" }}
          >
            <Txt style={{ fontFamily: fonts.bodySemi, fontSize: 14 }} color={active ? "#ffffff" : NIGHT.muted}>
              {option.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

// Campo com moldura, no visual noturno. Na web o navegador preenche e-mail/senha salvos assim que a
// página abre: o campo fica somente leitura até a pessoa tocar nele (mesmo comportamento do Input padrão).
function NightField({ label, error, right, ...props }: TextInputProps & { label: string; error?: string; right?: React.ReactNode }) {
  const [armed, setArmed] = useState(Platform.OS !== "web");
  const [focused, setFocused] = useState(false);
  const borderColor = error ? NIGHT.danger : focused ? NIGHT.primary : NIGHT.border;
  return (
    <View style={{ gap: 5 }}>
      <Txt variant="marginalia" color={NIGHT.muted}>
        {label}
      </Txt>
      <View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderColor, borderRadius: 14, backgroundColor: "#101514", paddingLeft: 12, paddingRight: right ? 4 : 12 }}>
        <TextInput
          placeholderTextColor={NIGHT.muted}
          accessibilityLabel={label}
          {...props}
          readOnly={!armed}
          onFocus={e => {
            setArmed(true);
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          style={[
            { flex: 1, minHeight: 44, fontSize: 15, color: NIGHT.ink, fontFamily: fonts.body, outlineWidth: 0, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
            props.style,
          ]}
        />
        {right}
      </View>
      {error ? <FieldError text={error} /> : null}
    </View>
  );
}

// Botão de login social no modelo claro padrão do Google, com o "G" colorido.
function SocialButton({ label, loading, disabled, onPress }: { label: string; loading: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        height: 48,
        borderRadius: 24,
        backgroundColor: "#ffffff",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        opacity: disabled && !loading ? 0.6 : pressed ? 0.9 : 1,
      })}
    >
      {loading ? <ActivityIndicator size="small" color="#1f1f1f" /> : <GoogleG size={20} />}
      <Txt style={{ fontSize: 15, fontWeight: "700" }} color="#1f1f1f">
        {label}
      </Txt>
    </Pressable>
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
