import { View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Txt } from "@/components/ui";
import { Corv } from "@/components/Corv";
import { useTheme } from "@/theme";

// Rota que não existe: mostra uma tela em português em vez da padrão do Expo Router (em inglês).
export default function NotFoundScreen() {
  const theme = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, gap: 14 }}>
        <Corv pose="apontando" size={140} />
        <Txt variant="display" style={{ textAlign: "center" }}>
          Essa página não existe
        </Txt>
        <Txt muted style={{ textAlign: "center", maxWidth: 320, lineHeight: 22 }}>
          O endereço pode ter mudado ou estar errado. Volte para o início e continue de lá.
        </Txt>
        <View style={{ width: "100%", maxWidth: 240, marginTop: 8 }}>
          <Button label="Ir para o início" onPress={() => router.replace("/")} />
        </View>
      </View>
    </SafeAreaView>
  );
}
