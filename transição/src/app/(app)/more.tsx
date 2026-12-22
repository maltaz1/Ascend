import { Grid } from "@/components/responsive";
import { useEffect, useState } from "react";
import { Image, Pressable, View } from "react-native";
import { router, type Href } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAuth } from "@/hooks/useAuth";
import { useStore } from "@/hooks/useStore";
import { supabase } from "@/lib/supabase";
import { IS_DEMO } from "@/demo";
import { isProSection, type Section } from "@/navigation";
import { Card, Screen, SectionTitle, Txt } from "@/components/ui";
import { Corv } from "@/components/Corv";
import { replayCorvIntro } from "@/components/CorvMoments";
import { fonts, useTheme, withAlpha } from "@/theme";

type IconName = keyof typeof Ionicons.glyphMap;
type Item = { section: Section; href: string; title: string; caption: string; icon: IconName };

// Áreas de uso: cartões. Todos os ícones usam a mesma cor do tema (cor diferente sugeria um significado que não existe).
const AREAS: Item[] = [
  { section: "academy", href: "/academy", title: "Saúde", caption: "Treino e alimentação", icon: "heart-outline" },
  { section: "financial", href: "/financial", title: "Financeiro", caption: "Entradas e gastos", icon: "wallet-outline" },
  { section: "notes", href: "/notes", title: "Notas", caption: "Ideias e pastas", icon: "document-text-outline" },
  { section: "calendar", href: "/calendar", title: "Calendário", caption: "Compromissos", icon: "calendar-outline" },
];

// Telas de consulta: lista.
const PROGRESS: Item[] = [
  { section: "dashboard", href: "/dashboard", title: "Desempenho", caption: "Tarefas, hábitos e metas em gráficos", icon: "bar-chart-outline" },
  { section: "evolution", href: "/evolution", title: "Evolução", caption: "Carga e volume dos treinos", icon: "trending-up-outline" },
  { section: "achievements", href: "/achievements", title: "Conquistas", caption: "O que você já ganhou e o que falta", icon: "trophy-outline" },
];

// Aba "Mais": tudo o que não cabe na barra inferior.
export default function MoreScreen() {
  const theme = useTheme();
  const { user, isPro, founder } = useAuth();
  const data = useStore();
  const name = data.user.name?.split(" ")[0] || "Você";
  // Foto do perfil (a mesma que as Configurações mostram); sem foto, a inicial do nome.
  const [avatar, setAvatar] = useState<string | null>(null);
  useEffect(() => {
    if (IS_DEMO || !user) return;
    void supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", user.id)
      .single()
      .then(({ data: row }) => setAvatar(row?.avatar_url || null));
  }, [user]);

  return (
    <Screen title="Mais" subtitle="Tudo o que o Ascend faz por você">
      <Card onPress={() => router.push("/settings")} style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        {avatar ? (
          <Image source={{ uri: avatar }} style={{ width: 54, height: 54, borderRadius: 27, borderWidth: 2, borderColor: theme.border }} accessibilityLabel="Sua foto" />
        ) : (
          <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: theme.primarySolid, alignItems: "center", justifyContent: "center" }}>
            <Txt variant="h2" color="#fff">
              {name.charAt(0).toUpperCase()}
            </Txt>
          </View>
        )}
        <View style={{ flex: 1, gap: 6 }}>
          <Txt variant="h2">{name}</Txt>
          <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
            <Pill label={`Nível ${data.user.level}`} color={theme.primaryInk} />
            {founder ? <Pill label="Fundador" color={theme.primaryInk} icon="star" /> : null}
            <Pill label={isPro ? "Pro" : "Grátis"} color={theme.primaryInk} />
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color={theme.inkMuted} />
      </Card>

      <SectionTitle>Áreas</SectionTitle>
      <Grid min={150} gap={12}>
        {AREAS.map(item => {
          const locked = !isPro && isProSection(item.section);
          return (
            <Pressable
              key={item.href}
              onPress={() => router.push(item.href as Href)}
              accessibilityRole="button"
              accessibilityLabel={locked ? `${item.title}, recurso Pro` : item.title}
              style={({ pressed }) => ({
                width: "100%",
                minHeight: 124,
                justifyContent: "space-between",
                gap: 22,
                padding: 16,
                borderRadius: 24,
                backgroundColor: theme.surface,
                borderWidth: 1,
                borderColor: theme.border,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              })}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Ionicons name={item.icon} size={26} color={theme.primaryInk} />
                {locked ? <Ionicons name="lock-closed-outline" size={16} color={theme.inkMuted} /> : null}
              </View>
              <View>
                <Txt variant="h3" style={{ fontSize: 16.5 }}>
                  {item.title}
                </Txt>
                <Txt variant="caption" muted>
                  {item.caption}
                </Txt>
              </View>
            </Pressable>
          );
        })}
      </Grid>

      <SectionTitle>Seu progresso</SectionTitle>
      <Card padded={false}>
        {PROGRESS.map((item, index) => {
          const locked = !isPro && isProSection(item.section);
          return (
            <View key={item.href}>
              {index > 0 ? <Divider /> : null}
              <Row
                icon={item.icon}
                title={item.title}
                caption={item.caption}
                locked={locked}
                label={locked ? `${item.title}, recurso Pro` : item.title}
                onPress={() => router.push(item.href as Href)}
              />
            </View>
          );
        })}
      </Card>

      <Card padded={false}>
        <Pressable onPress={replayCorvIntro} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 16, minHeight: 44 }} accessibilityRole="button">
          <View style={{ width: 28, alignItems: "center" }}>
            <Corv pose="joinha" size={34} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">Conhecer o Corv</Txt>
            <Txt variant="caption" muted>
              Rever a apresentação do app
            </Txt>
          </View>
          <Ionicons name="chevron-forward" size={20} color={theme.inkMuted} />
        </Pressable>
        <Divider />
        <Row icon="options-outline" title="Configurações" caption="Tema, conta, plano e lembretes" onPress={() => router.push("/settings")} />
      </Card>
    </Screen>
  );
}

function Divider() {
  const theme = useTheme();
  return <View style={{ height: 1, backgroundColor: theme.border, marginHorizontal: 16 }} />;
}

// Linha de lista: ícone na mesma coluna, título, legenda e seta.
function Row({ icon, title, caption, onPress, locked, label }: { icon: IconName; title: string; caption: string; onPress: () => void; locked?: boolean; label?: string }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label ?? title} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 16, minHeight: 44 }}>
      <View style={{ width: 28, alignItems: "center" }}>
        <Ionicons name={icon} size={22} color={theme.primaryInk} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong">{title}</Txt>
        <Txt variant="caption" muted>
          {caption}
        </Txt>
      </View>
      {locked ? <Ionicons name="lock-closed-outline" size={16} color={theme.inkMuted} /> : null}
      <Ionicons name="chevron-forward" size={20} color={theme.inkMuted} />
    </Pressable>
  );
}

function Pill({ label, color, icon }: { label: string; color: string; icon?: IconName }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: withAlpha(color, 0.16),
        borderWidth: 1,
        borderColor: withAlpha(color, 0.4),
      }}
    >
      {icon ? <Ionicons name={icon} size={11} color={color} /> : null}
      <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 0.4, textTransform: "uppercase" }} color={color}>
        {label}
      </Txt>
    </View>
  );
}
