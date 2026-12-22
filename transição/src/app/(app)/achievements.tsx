import { Grid } from "@/components/responsive";
import { View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useStore } from "@/hooks/useStore";
import { Card, HeroCard, ProgressBar, ProgressRing, Screen, SectionTitle, Txt } from "@/components/ui";
import { fonts, useTheme } from "@/theme";
import { Corv } from "@/components/Corv";
import { Glyph } from "@/components/Glyph";
import { achievementProgress, achievementRatio, achievementRemaining } from "@/lib/achievementProgress";

// As descrições salvas usam "Complete"; o app inteiro diz "Conclua".
const verb = (text: string) => text.replace(/^Complete\b/, "Conclua");

// Porta de pages/Achievements.tsx.
export default function AchievementsScreen() {
  const theme = useTheme();
  const data = useStore();
  const unlocked = data.achievements.filter(a => a.unlockedAt);
  // A desbloquear: as mais perto de sair vêm primeiro.
  const locked = data.achievements
    .filter(a => !a.unlockedAt)
    .map(a => ({ a, p: achievementProgress(a.condition, data) }))
    .sort((x, y) => achievementRatio(y.p) - achievementRatio(x.p));
  const next = locked[0];
  let totalXP = data.user.xp;
  for (let l = 1; l < data.user.level; l++) totalXP += l * 100;
  const percent = data.achievements.length ? (unlocked.length / data.achievements.length) * 100 : 0;

  return (
    <Screen title="Conquistas" subtitle={`${unlocked.length}/${data.achievements.length} desbloqueadas`}>
      <Card style={{ flexDirection: "row", alignItems: "center", gap: 16 }} tone="amber">
        <ProgressRing percent={percent} size={84} stroke={8} color={theme.accent}>
          <Corv pose="joinha" size={58} />
        </ProgressRing>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="h2">Nível {data.user.level}</Txt>
          <Txt muted>{totalXP.toLocaleString("pt-BR")} XP no total</Txt>
          <Txt variant="caption" muted>
            {data.user.totalTasksCompleted} {data.user.totalTasksCompleted === 1 ? "tarefa" : "tarefas"} · {data.user.totalGoalsCompleted} {data.user.totalGoalsCompleted === 1 ? "meta concluída" : "metas concluídas"}
          </Txt>
        </View>
      </Card>

      {next ? (
        <HeroCard style={{ gap: 10 }}>
          <Txt style={{ fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 0.6, textTransform: "uppercase" }} color={theme.primaryInk}>
            Mais perto de você
          </Txt>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Glyph emoji={next.a.emoji} size={30} />
            <View style={{ flex: 1 }}>
              <Txt variant="h2">{next.a.title}</Txt>
              <Txt variant="caption" muted>
                {verb(next.a.description)}
              </Txt>
            </View>
          </View>
          {next.p ? (
            <>
              <ProgressBar percent={achievementRatio(next.p) * 100} color={theme.primary} height={8} />
              <Txt variant="label">
                {Math.min(next.p.value, next.p.goal)} de {next.p.goal} · {achievementRemaining(next.p)}
              </Txt>
            </>
          ) : null}
        </HeroCard>
      ) : null}

      <SectionTitle>Desbloqueadas</SectionTitle>
      {unlocked.length === 0 ? (
        <Card>
          <Txt muted>Conclua tarefas, hábitos e metas para ganhar suas primeiras conquistas.</Txt>
        </Card>
      ) : (
        <Grid min={340} gap={12}>
        {unlocked.map(a => (
          <Card key={a.id} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ width: 30, alignItems: "center" }}>
              <Glyph emoji={a.emoji} size={26} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="h3">{a.title}</Txt>
              <Txt variant="caption" muted>
                {verb(a.description)}
              </Txt>
            </View>
            <Txt variant="caption" color={theme.primaryInk}>
              {a.unlockedAt ? new Date(a.unlockedAt).toLocaleDateString("pt-BR") : ""}
            </Txt>
          </Card>
        ))}
        </Grid>
      )}

      <SectionTitle>A desbloquear</SectionTitle>
      <Grid min={340} gap={12}>
      {locked.map(({ a, p }) => (
        <Card key={a.id} style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ width: 30, alignItems: "center" }}>
              <Ionicons name="lock-closed-outline" size={20} color={theme.inkMuted} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="h3">{a.title}</Txt>
              <Txt variant="caption" muted>
                {verb(a.description)}
              </Txt>
            </View>
            {p ? (
              <Txt variant="caption" muted style={{ fontFamily: fonts.displaySemi }}>
                {Math.min(p.value, p.goal)} de {p.goal}
              </Txt>
            ) : null}
          </View>
          {p ? <ProgressBar percent={achievementRatio(p) * 100} color={theme.primary} height={6} /> : null}
        </Card>
      ))}
      </Grid>
    </Screen>
  );
}
