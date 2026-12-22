import { useRef, type ComponentRef } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/theme";
import { GlassIconButton, Txt } from "./ui";

// Página pública de texto (política de privacidade, termos). Abre sem login.
export type LegalSection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  after?: string[];
};

const BODY = { fontSize: 16, lineHeight: 25 } as const;

export function LegalPage({
  title,
  updated,
  intro,
  summary,
  sections,
  contactNote,
}: {
  title: string;
  updated: string;
  intro: string;
  /** Resumo curto ("Em resumo"), em linguagem simples. Opcional. */
  summary?: string[];
  sections: LegalSection[];
  contactNote: string;
}) {
  const theme = useTheme();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Record<string, number>>({});
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const jumpTo = (key: string) => scrollRef.current?.scrollTo({ y: Math.max(0, (offsets.current[key] ?? 0) - 12), animated: true });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ alignItems: "center", paddingHorizontal: 22, paddingVertical: 20 }}>
        <View style={{ width: "100%", maxWidth: 760, gap: 26 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <GlassIconButton icon="chevron-back" label="Voltar" onPress={goBack} />
            <Txt variant="label" muted>
              Última atualização: {updated}
            </Txt>
          </View>

          <View style={{ gap: 10 }}>
            <Txt variant="display">{title}</Txt>
            <Txt style={BODY}>{intro}</Txt>
          </View>

          {summary && summary.length > 0 ? (
            <View style={{ gap: 8, backgroundColor: theme.hero, borderColor: theme.heroBorder, borderWidth: 1, borderRadius: 18, padding: 16 }}>
              <Txt variant="h3">Em resumo</Txt>
              {summary.map(line => (
                <View key={line} style={{ flexDirection: "row", gap: 10 }}>
                  <Txt color={theme.primaryInk}>•</Txt>
                  <Txt style={{ flex: 1, ...BODY }}>{line}</Txt>
                </View>
              ))}
              <Txt variant="caption" muted>
                Este resumo não substitui o texto completo abaixo.
              </Txt>
            </View>
          ) : null}

          {sections.length > 3 ? (
            <View style={{ gap: 2 }}>
              <Txt variant="h3">Nesta página</Txt>
              {sections.map(s => (
                <Pressable key={s.title} onPress={() => jumpTo(s.title)} accessibilityRole="link" style={{ minHeight: 44, justifyContent: "center" }}>
                  <Txt variant="bodyStrong" color={theme.primaryInk}>
                    {s.title}
                  </Txt>
                </Pressable>
              ))}
            </View>
          ) : null}

          {sections.map(s => (
            <View key={s.title} style={{ gap: 10 }} onLayout={e => (offsets.current[s.title] = e.nativeEvent.layout.y)}>
              <Txt variant="h2">{s.title}</Txt>
              {s.paragraphs?.map(p => (
                <Txt key={p} style={BODY}>
                  {p}
                </Txt>
              ))}
              {s.bullets?.map(b => (
                <View key={b} style={{ flexDirection: "row", gap: 10, paddingRight: 8 }}>
                  <Txt muted style={BODY}>
                    •
                  </Txt>
                  <Txt style={{ flex: 1, ...BODY }}>{b}</Txt>
                </View>
              ))}
              {s.after?.map(p => (
                <Txt key={p} style={BODY}>
                  {p}
                </Txt>
              ))}
            </View>
          ))}

          <View style={{ gap: 8 }}>
            <Txt variant="h2">Contato</Txt>
            <Txt style={BODY}>{contactNote}</Txt>
            <Pressable onPress={() => void Linking.openURL("mailto:ascendprod1@gmail.com")} accessibilityRole="link" style={{ minHeight: 44, justifyContent: "center" }}>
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
