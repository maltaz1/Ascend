import { router } from "expo-router";
import { Button, Screen, Txt } from "@/components/ui";

// Rota que não existe: mostra uma tela em português em vez da padrão do Expo Router (em inglês).
export default function NotFoundScreen() {
  return (
    <Screen title="Página não encontrada" subtitle="O endereço que você abriu não existe no Ascend.">
      <Txt muted>Confira o link ou volte para o início.</Txt>
      <Button label="Voltar ao início" onPress={() => router.replace("/")} />
    </Screen>
  );
}
