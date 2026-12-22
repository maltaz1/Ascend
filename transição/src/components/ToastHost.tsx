import { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { hasOverlay, subscribeOverlay, subscribeToasts, type Toast } from "@/lib/toast";
import { fonts, useTheme } from "@/theme";
import { Corv, type CorvPose } from "./Corv";

// O Corv acompanha cada aviso: joinha no que deu certo, braços cruzados no erro.
const TOAST_POSE: Record<Toast["type"], CorvPose> = { success: "joinha", error: "bracos", warning: "bracos", info: "apontando" };

// Lista de avisos com fundo sólido. Usada no topo da tela (ToastHost) e dentro do Sheet aberto.
export function ToastList({ style }: { style?: object }) {
  const theme = useTheme();
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(
    () =>
      subscribeToasts(toast => {
        setToasts(current => [...current, toast]);
        setTimeout(() => setToasts(current => current.filter(t => t.id !== toast.id)), toast.duration);
      }),
    []
  );

  if (toasts.length === 0) return null;

  const colors = { success: theme.success, error: theme.danger, warning: theme.warning, info: theme.primary };

  return (
    <View pointerEvents="none" style={[{ gap: 8 }, style]}>
      {toasts.map(toast => (
        <View
          key={toast.id}
          accessibilityRole={Platform.OS === "web" ? ("alert" as never) : undefined}
          accessibilityLiveRegion={toast.type === "error" ? "assertive" : "polite"}
          style={[styles.toast, { backgroundColor: theme.surface, borderColor: theme.border, borderLeftColor: colors[toast.type] }]}
        >
          <Corv pose={TOAST_POSE[toast.type]} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.ink, fontFamily: fonts.bodySemi, fontSize: 14 }}>{toast.title}</Text>
            {toast.description ? (
              <Text style={{ color: theme.inkMuted, fontFamily: fonts.body, fontSize: 13, marginTop: 2 }}>{toast.description}</Text>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

// Substitui o <Toaster /> do sonner usado no web. Com um pop-up aberto, quem mostra é o próprio pop-up.
export function ToastHost() {
  const insets = useSafeAreaInsets();
  const [covered, setCovered] = useState(hasOverlay());
  useEffect(() => subscribeOverlay(() => setCovered(hasOverlay())), []);
  if (covered) return null;
  return <ToastList style={[styles.container, { top: insets.top + 8 }]} />;
}

const styles = StyleSheet.create({
  container: { position: "absolute", left: 16, right: 16 },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 12,
    padding: 12,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
});
