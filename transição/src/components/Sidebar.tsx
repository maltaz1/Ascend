import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAuth } from "@/hooks/useAuth";
import { useStore } from "@/hooks/useStore";
import { isProSection, type Section } from "@/navigation";
import { fonts, useTheme, withAlpha } from "@/theme";
import { SIDEBAR_WIDTH } from "./responsive";
import { ProgressBar } from "./ui";

const logo = require("../../assets/logo-taskbar.png");

type IconName = keyof typeof Ionicons.glyphMap;
type NavItem = { label: string; icon: IconName; href: string; section?: Section };

// Menu lateral do computador: todas as áreas à vista, em grupos, com o perfil embaixo.
const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: "Dia a dia",
    items: [
      { label: "Hoje", icon: "sunny-outline", href: "/" },
      { label: "Tarefas", icon: "checkbox-outline", href: "/tasks", section: "tasks" },
      { label: "Hábitos", icon: "flame-outline", href: "/habits", section: "habits" },
      { label: "Metas", icon: "radio-button-on-outline", href: "/goals", section: "goals" },
      { label: "Calendário", icon: "calendar-outline", href: "/calendar", section: "calendar" },
      { label: "Notas", icon: "document-text-outline", href: "/notes", section: "notes" },
    ],
  },
  {
    title: "Corpo e dinheiro",
    items: [
      { label: "Academia", icon: "barbell-outline", href: "/academy", section: "academy" },
      { label: "Dieta", icon: "nutrition-outline", href: "/diet", section: "diet" },
      { label: "Financeiro", icon: "wallet-outline", href: "/financial", section: "financial" },
    ],
  },
  {
    title: "Você",
    items: [
      { label: "Eu", icon: "person-outline", href: "/eu", section: "eu" },
      { label: "Dashboard", icon: "stats-chart-outline", href: "/dashboard", section: "dashboard" },
      { label: "Evolução", icon: "trending-up-outline", href: "/evolution", section: "evolution" },
      { label: "Conquistas", icon: "trophy-outline", href: "/achievements", section: "achievements" },
    ],
  },
];

function isActive(href: string, pathname: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ pathname, onAdd }: { pathname: string; onAdd: () => void }) {
  const theme = useTheme();
  const { user } = useStore();
  const { isPro } = useAuth();
  const need = Math.max(1, user.level * 100);
  const name = user.name?.split(" ")[0] || "Você";

  const item = (it: NavItem) => {
    const active = isActive(it.href, pathname);
    const locked = !!it.section && !isPro && isProSection(it.section);
    return (
      <Pressable
        key={it.href}
        onPress={() => router.replace((locked ? "/settings" : it.href) as Href)}
        accessibilityRole="link"
        accessibilityState={{ selected: active }}
        accessibilityLabel={locked ? `${it.label}, recurso Pro` : it.label}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
          styles.item,
          { backgroundColor: active ? theme.raised : hovered || pressed ? withAlpha(theme.ink, 0.04) : "transparent" },
        ]}
      >
        {active ? <View style={[styles.bar, { backgroundColor: theme.primary }]} /> : null}
        <Ionicons name={it.icon} size={19} color={active ? theme.primaryInk : theme.inkMuted} />
        <Text style={{ flex: 1, fontFamily: active ? fonts.bodySemi : fonts.bodyMedium, fontSize: 14.5, color: active ? theme.ink : theme.inkMuted }}>
          {it.label}
        </Text>
        {locked ? <Ionicons name="lock-closed-outline" size={13} color={theme.inkMuted} /> : null}
      </Pressable>
    );
  };

  return (
    <View style={[styles.side, { width: SIDEBAR_WIDTH, backgroundColor: theme.bg, borderRightColor: theme.border }]}>
      <View style={styles.brand}>
        <View style={[styles.brandMark, { backgroundColor: theme.primary }]}>
          <Image source={logo} style={{ width: 20, height: 20, tintColor: "#fff" }} resizeMode="contain" />
        </View>
        <Text style={{ flex: 1, fontFamily: fonts.displaySemi, fontSize: 19, letterSpacing: -0.3, color: theme.ink }}>Ascend</Text>
        {isPro ? (
          <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: theme.primarySoft }}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: 11, color: theme.primaryInk }}>Pro</Text>
          </View>
        ) : null}
      </View>

      <Pressable
        onPress={onAdd}
        accessibilityRole="button"
        accessibilityLabel="Adicionar"
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
          styles.add,
          { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1, transform: [{ translateY: hovered ? -1 : 0 }] },
        ]}
      >
        <Ionicons name="add" size={20} color="#fff" />
        <Text style={{ flex: 1, fontFamily: fonts.bodySemi, fontSize: 14.5, color: "#fff" }}>Adicionar</Text>
      </Pressable>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 18 }} showsVerticalScrollIndicator={false}>
        {NAV.map(group => (
          <View key={group.title} style={{ gap: 2 }}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: 12, color: theme.inkMuted, opacity: 0.75, paddingHorizontal: 12, marginBottom: 4 }}>
              {group.title}
            </Text>
            {group.items.map(item)}
          </View>
        ))}
      </ScrollView>

      <View style={{ gap: 10 }}>
        {item({ label: "Configurações", icon: "settings-outline", href: "/settings", section: "settings" })}
        <Pressable
          onPress={() => router.replace("/eu")}
          accessibilityRole="button"
          accessibilityLabel="Abrir seu perfil"
          style={[styles.profile, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
            <Text style={{ fontFamily: fonts.displaySemi, fontSize: 15, color: theme.primaryInk }}>{name.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.bodySemi, fontSize: 14, color: theme.ink }}>
                {name}
              </Text>
              <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 12, color: theme.inkMuted }}>Nv {user.level}</Text>
            </View>
            <ProgressBar percent={(user.xp / need) * 100} color={theme.primary} height={5} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  side: { position: "absolute", top: 0, bottom: 0, left: 0, borderRightWidth: 1, paddingHorizontal: 14, paddingTop: 22, paddingBottom: 18, gap: 20 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 6 },
  brandMark: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  item: { flexDirection: "row", alignItems: "center", gap: 12, height: 38, paddingHorizontal: 12, borderRadius: 10, overflow: "hidden" },
  bar: { position: "absolute", left: 0, top: 9, bottom: 9, width: 3, borderRadius: 2 },
  add: { flexDirection: "row", alignItems: "center", gap: 10, height: 40, paddingHorizontal: 12, borderRadius: 12 },
  profile: { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 14, borderWidth: 1 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});
