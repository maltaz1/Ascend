import { Linking, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/theme";
import { Txt } from "./ui";

// Página pública de texto (política de privacidade, termos). Abre sem login.
export type LegalSection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  after?: string[];
};

export function LegalPage({
  title,
  updated,
  intro,
  sections,
  contactNote,
}: {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
  contactNote: string;
}) {
  const theme = useTheme();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView contentContainerStyle={{ alignItems: "center", paddingHorizontal: 22, paddingVertical: 28 }}>
        <View style={{ width: "100%", maxWidth: 760, gap: 26 }}>
          <Pressable onPress={goBack} accessibilityRole="button" hitSlop={10}>
            <Txt variant="label" color={theme.primaryInk}>
              ← Voltar
            </Txt>
          </Pressable>

          <View style={{ gap: 10 }}>
            <Txt variant="display">{title}</Txt>
            <Txt variant="caption" muted>
              Última atualização: {updated}
            </Txt>
            <Txt style={{ lineHeight: 22 }} muted>
              {intro}
            </Txt>
          </View>

          {sections.map((s) => (
            <View key={s.title} style={{ gap: 10 }}>
              <Txt variant="h2">{s.title}</Txt>
              {s.paragraphs?.map((p) => (
                <Txt key={p} style={{ lineHeight: 22 }} muted>
                  {p}
                </Txt>
              ))}
              {s.bullets?.map((b) => (
                <View key={b} style={{ flexDirection: "row", gap: 10, paddingRight: 8 }}>
                  <Txt muted>•</Txt>
                  <Txt style={{ flex: 1, lineHeight: 22 }} muted>
                    {b}
                  </Txt>
                </View>
              ))}
              {s.after?.map((p) => (
                <Txt key={p} style={{ lineHeight: 22 }} muted>
                  {p}
                </Txt>
              ))}
            </View>
          ))}

          <View style={{ gap: 8 }}>
            <Txt variant="h2">Contato</Txt>
            <Txt style={{ lineHeight: 22 }} muted>
              {contactNote}
            </Txt>
            <Pressable
              onPress={() => void Linking.openURL("mailto:ascendprod1@gmail.com")}
              accessibilityRole="link"
            >
              <Txt variant="bodyStrong" color={theme.primaryInk}>
                ascendprod1@gmail.com
              </Txt>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
