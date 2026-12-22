import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { confirm } from "@/lib/confirm";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { deleteNote, getNotes, updateNote } from "@/lib/notes";
import { getFolders } from "@/lib/noteFolders";
import { htmlToText, textToHtml } from "@/lib/noteText";
import type { NoteDatabaseRow, NoteFolderDatabaseRow } from "@/lib/database/types";
import { notifyError, notifySuccess } from "@/lib/notifications";
import { IS_DEMO } from "@/demo";
import { ProGate } from "@/components/ProGate";
import { Card, IconButton, Screen, Txt } from "@/components/ui";
import { fonts, useTheme } from "@/theme";

type SyncStatus = "idle" | "typing" | "saving" | "synced" | "error";
const STATUS_LABEL: Record<SyncStatus, string> = { idle: "", typing: "Salvando...", saving: "Salvando...", synced: "Salva", error: "Não salvou" };

// Qualquer tag além dos parágrafos que o app mesmo gera: negrito, listas, títulos feitos no site.
// HTML realmente vazio: só <p>/<br> sem texto, sem imagem, vídeo, tabela ou outra tag.
const isEmptyHtml = (html: string) => !hasRichFormatting(html) && (html || "").replace(/<[^>]*>/g, "").replace(/&nbsp;|\s/g, "") === "";
const hasRichFormatting = (html: string) => /<(?!\/?(p|br)\b)[a-z]/i.test(html || "");
const DEFAULT_TITLE = "Nova nota";

// Editor de nota: salva sozinho 0,8 s depois de parar de digitar (como o web),
// tem o botão Salvar, Favoritar / Fixar / Excluir, pasta e contador de caracteres.
export default function NoteEditorScreen() {
  return (
    <ProGate section="notes">
      <NoteEditor />
    </ProGate>
  );
}

function NoteEditor() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [note, setNote] = useState<NoteDatabaseRow | null>(null);
  const [folders, setFolders] = useState<NoteFolderDatabaseRow[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<SyncStatus>("idle");
  const [showMenu, setShowMenu] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const pending = useRef(false);
  const bodyChanged = useRef(false);
  const latest = useRef({ title: "", body: "", content: "" });
  const loaded = useRef(false);
  const richAccepted = useRef(false);
  const rich = useRef(false);
  const startedEmpty = useRef(false);

  useEffect(() => {
    void (async () => {
      const [notes, f] = await Promise.all([getNotes(), getFolders()]);
      const found = notes.find(n => n.id === id) ?? null;
      setFolders(f);
      setNote(found);
      setLoadingNotes(false);
      if (found) {
        setTitle(found.title);
        setBody(htmlToText(found.content));
        latest.current = { title: found.title, body: htmlToText(found.content), content: found.content };
        loaded.current = true;
        rich.current = hasRichFormatting(found.content);
        startedEmpty.current = isEmptyHtml(found.content);
      }
    })();
  }, [id]);

  // Só reescreve o conteúdo se o texto foi editado aqui; assim a formatação feita no site não se perde.
  const payload = () => ({
    title: latest.current.title,
    content: bodyChanged.current ? textToHtml(latest.current.body) : latest.current.content,
  });

  const persist = async (manual: boolean) => {
    if (!id) return;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    try {
      setStatus("saving");
      await updateNote(id, payload());
      pending.current = false;
      setStatus("synced");
      if (manual) notifySuccess("Nota salva!");
    } catch {
      setStatus("error");
      notifyError("Erro ao salvar nota", "Toque em \"Tentar de novo\" no topo.");
    }
  };

  const schedule = () => {
    pending.current = true;
    setStatus("typing");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void persist(false), 800);
  };

  // Ao sair com algo pendente, salva na hora.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      const l = latest.current;
      // Nota recém-criada e abandonada (sem título próprio e sem texto) é descartada.
      // Nunca apaga nota que já tinha texto ou que a pessoa escreveu.
      const abandoned = loaded.current && !rich.current && startedEmpty.current && isEmptyHtml(l.content) && !bodyChanged.current && l.body.trim() === "" && [DEFAULT_TITLE, ""].includes(l.title.trim());
      if (abandoned && id && !IS_DEMO) {
        void deleteNote(id).catch(() => {});
        return;
      }
      if (pending.current && id) void updateNote(id, payload());
    },
    [id]
  );

  const toggle = async (field: "favorite" | "fixed") => {
    if (!note || !id) return;
    const value = !note[field];
    setNote({ ...note, [field]: value });
    try {
      await updateNote(id, { [field]: value });
    } catch {
      notifyError("Erro ao atualizar nota");
    }
  };

  const setFolder = async (folderId: string | null) => {
    if (!note || !id) return;
    setNote({ ...note, folder_id: folderId });
    try {
      await updateNote(id, { folder_id: folderId });
    } catch {
      notifyError("Erro ao atualizar nota");
    }
  };

  const remove = () => {
    confirm({
      title: "Excluir nota?",
      message: `"${title.trim() || "Sem título"}" será excluída e não dá para desfazer.`,
      confirmLabel: "Excluir nota",
      danger: true,
      onConfirm: async () => {
        if (!id) return;
        pending.current = false;
        bodyChanged.current = true; // evita o descarte automático ao sair
        if (timer.current) clearTimeout(timer.current);
        try {
          await deleteNote(id);
          notifySuccess("Nota excluída!");
          router.back();
        } catch {
          notifyError("Erro ao excluir nota");
        }
      },
    });
  };

  if (!note) {
    return (
      <Screen back title="Nota">
        <Txt muted>{loadingNotes ? "Carregando nota..." : "Esta nota não existe ou foi apagada."}</Txt>
      </Screen>
    );
  }

  const statusColor = status === "synced" ? theme.success : status === "error" ? theme.danger : theme.inkMuted;

  return (
    <Screen
      back
      right={
        <View style={{ flexDirection: "row", gap: 8 }}>
          {status === "error" ? (
            <Pressable onPress={() => void persist(false)} accessibilityLabel="Tentar salvar de novo" style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 8 }}>
              <Txt variant="label" color={theme.danger} style={{ fontFamily: fonts.bodyBold }}>
                Tentar de novo
              </Txt>
            </Pressable>
          ) : STATUS_LABEL[status] ? (
            <View style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 4 }} accessibilityLiveRegion="polite">
              <Ionicons name={status === "synced" ? "checkmark-circle" : "sync-outline"} size={16} color={statusColor} />
              <Txt variant="label" color={statusColor}>
                {STATUS_LABEL[status]}
              </Txt>
            </View>
          ) : null}
          <IconButton icon="ellipsis-vertical" label="Mais opções" onPress={() => setShowMenu(v => !v)} />
        </View>
      }
    >
      {showMenu ? (
        <Card padded={false} style={{ gap: 0, overflow: "hidden" }}>
          <MenuRow
            label="Fixar"
            icon={note.fixed ? "pin" : "pin-outline"}
            color={note.fixed ? theme.accent : theme.inkMuted}
            onPress={() => {
              setShowMenu(false);
              void toggle("fixed");
            }}
          />
          <MenuRow
            label="Excluir Nota"
            icon="trash-outline"
            color={theme.danger}
            divider
            danger
            onPress={() => {
              setShowMenu(false);
              remove();
            }}
          />
        </Card>
      ) : null}

      <Card style={{ gap: 6 }}>
        <TextInput
          value={title}
          onChangeText={text => {
            setTitle(text);
            latest.current.title = text;
            schedule();
          }}
          placeholder="Título da nota"
          placeholderTextColor={theme.inkMuted}
          style={{ fontFamily: fonts.display, fontSize: 24, color: theme.ink }}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {[{ id: null as string | null, name: "Sem pasta" }, ...folders].map(f => (
            <Pressable
              key={f.id ?? "none"}
              onPress={() => void setFolder(f.id)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 14,
                minHeight: 44,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: note.folder_id === f.id ? theme.primary : theme.border,
                backgroundColor: note.folder_id === f.id ? theme.primarySoft : theme.surface,
              }}
            >
              <Txt variant="label" color={note.folder_id === f.id ? theme.primaryInk : undefined}>{f.name}</Txt>
            </Pressable>
          ))}
        </ScrollView>
        <TextInput
          value={body}
          onChangeText={text => {
            // Nota com formatação do site: avisa antes da primeira edição (editar aqui vira texto simples).
            if (rich.current && !richAccepted.current) {
              confirm({
                title: "Esta nota tem formatação",
                message: "Negrito, listas e títulos feitos no site viram texto simples se você editar o texto aqui. O título e a pasta não são afetados.",
                confirmLabel: "Editar mesmo assim",
                cancelLabel: "Deixar como está",
                onConfirm: () => {
                  richAccepted.current = true;
                },
              });
              return;
            }
            setBody(text);
            latest.current.body = text;
            bodyChanged.current = true;
            schedule();
          }}
          placeholder="Comece a escrever..."
          placeholderTextColor={theme.inkMuted}
          multiline
          style={{ fontFamily: fonts.body, fontSize: 17, lineHeight: 28, color: theme.ink, minHeight: 320, textAlignVertical: "top" }}
        />
      </Card>

      <Txt variant="caption" muted style={{ textAlign: "right" }}>
        {body.length} caracteres
      </Txt>
    </Screen>
  );
}

function MenuRow({
  label,
  icon,
  color,
  onPress,
  divider,
  danger,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  onPress: () => void;
  divider?: boolean;
  danger?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, minHeight: 48, borderTopWidth: divider ? 1 : 0, borderTopColor: theme.border }}
    >
      <Ionicons name={icon} size={16} color={color} />
      <Txt variant="label" color={danger ? theme.danger : theme.ink}>
        {label}
      </Txt>
    </Pressable>
  );
}
