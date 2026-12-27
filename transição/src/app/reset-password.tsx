import { useState } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import { translateAuthError } from "@/lib/authErrors";
import { notifyError, notifySuccess } from "@/lib/notifications";
import { Button, Input, Txt } from "@/components/ui";
import { useTheme } from "@/theme";

// Destino do e-mail "Esqueci a senha". O link abre com uma sessão de recuperação,
// que o Supabase lê da URL sozinho; sem ela o link venceu ou já foi usado.
export default function ResetPassword() {
  const theme = useTheme();
  const { user } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const save = async () => {
    // Mesma regra do cadastro (login.tsx).
    if (!/^(?=.*[A-Z])(?=.*[a-z])(?=.*\d).{8,}$/.test(password)) {
      setError("Use pelo menos 8 caracteres, com letra maiúscula, minúscula e número.");
      return;
    }
    if (password !== confirm) {
      setError("As senhas não coincidem.");
      return;
    }
    setError("");
    setLoading(true);
    const { error: failure } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (failure) {
      notifyError("Não foi possível alterar a senha", translateAuthError(failure.message, "recover").message);
      return;
    }
    notifySuccess("Senha atualizada com sucesso!");
    router.replace("/");
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 20 }} keyboardShouldPersistTaps="handled">
        <View
          style={{ width: "100%", maxWidth: 440, gap: 16, padding: 20, borderRadius: 24, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface }}
        >
          <Txt variant="h2">Nova senha</Txt>
          {user ? (
            <>
              <Input
                label="Senha"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!visible}
                autoComplete="new-password"
                autoCapitalize="none"
              />
              <Input
                label="Confirmar senha"
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry={!visible}
                autoComplete="new-password"
                autoCapitalize="none"
                onSubmitEditing={save}
              />
              {error ? <Txt color={theme.danger}>{error}</Txt> : null}
              <Button label={visible ? "Ocultar senha" : "Mostrar senha"} variant="ghost" onPress={() => setVisible(!visible)} />
              <Button label="Alterar senha" onPress={save} loading={loading} />
            </>
          ) : (
            <>
              <Txt muted>Este link venceu ou já foi usado. Peça um novo em “Esqueci a senha”, na tela de entrada.</Txt>
              <Button label="Ir para a entrada" onPress={() => router.replace("/login")} />
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
