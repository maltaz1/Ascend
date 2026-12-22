import { useCallback, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { confirm } from "@/lib/confirm";
import { router, useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { createNote, getNotes } from "@/lib/notes";
import { createFolder, deleteFolder, getFolders } from "@/lib/noteFolders";
import type { NoteDatabaseRow, NoteFolderDatabaseRow } from "@/lib/database/types";
import { notifyError, notifyInfo, notifySuccess } from "@/lib/notifications";
import { IS_DEMO } from "@/demo";
import { ProGate } from "@/components/ProGate";
import { Button, Card, EmptyState, IconButton, Input, Marginalia, Screen, Txt } from "@/components/ui";
import { fonts, useTheme } from "@/theme";
import { useNewParam } from "@/hooks/useNewParam";

// Mesma prévia e data relativa da lista do web.
function notePreview(html: string | null | undefined, max = 120): string {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function relativeDate(value: string): string {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "hoje";
  if (date.toDateString() === yesterday.toDateString()) return "ontem";
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).toLowerCase();
}

// Porta de pages/Notes.tsx: busca, Fixadas, Pastas e Notas.
export default function NotesScreen() {
  return (
    <ProGate section="notes">
      <NotesList />
    </ProGate>
  );
}

function NotesList() {
  const theme = useTheme();
  const [notes, setNotes] = useState<NoteDatabaseRow[]>([]);
  const [folders, setFolders] = useState<NoteFolderDatabaseRow[]>([]);
  const [activeFolder, setActiveFolder] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [folderName, setFolderName] = useState("");
  // Antes, carregando e erro mostravam "Nenhuma nota ainda".
  const [status, setStatus] = useState<"loading" | "ready" | "error">(IS_DEMO ? "ready" : "loading");

  const reload = useCallback(async () => {
    if (IS_DEMO) return;
    try {
      const [n, f] = await Promise.all([getNotes(), getFolders()]);
      setNotes(n);
      setFolders(f);
      setStatus("ready");
    } catch {
      setStatus("error");
      notifyError("Erro ao carregar notas");
    }
  }, []);

  // Recarrega ao voltar do editor.
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  const folderNameOf = (note: NoteDatabaseRow) => (note.folder_id ? folders.find(f => f.id === note.folder_id)?.name || "Sem pasta" : "Sem pasta");
  const query = search.trim().toLowerCase();
  // A busca olha título e texto inteiro (não só os 120 caracteres da prévia).
  const matches = (n: NoteDatabaseRow) => !query || n.title.toLowerCase().includes(query) || notePreview(n.content, Infinity).toLowerCase().includes(query);
  const filtered = notes.filter(n => matches(n) && (!activeFolder || folderNameOf(n) === activeFolder));
  const fixed = filtered.filter(n => n.fixed);
  const others = filtered.filter(n => !n.fixed);

  const newNote = async () => {
    try {
      const created = await createNote({
        title: "Nova nota",
        content: "",
        favorite: false,
        fixed: false,
        folder_id: activeFolder ? folders.find(f => f.name === activeFolder)?.id || null : null,
      });
      if (created) {
        notifySuccess("Nota criada!");
        router.push({ pathname: "/notes/[id]", params: { id: created.id } });
      } else notifyError("Erro ao criar nota", "Entre na sua conta e tente de novo.");
    } catch (error) {
      const proOnly = error instanceof Error && error.message.includes("Only Pro");
      notifyError("Erro ao criar nota", proOnly ? "Notas fazem parte do plano Pro." : error instanceof Error ? error.message : undefined);
    }
  };
  useNewParam(() => void newNote());

  const addFolder = async () => {
    const name = folderName.trim();
    if (!name) return;
    if (folders.some(f => f.name.toLowerCase() === name.toLowerCase())) {
      notifyInfo("Esta pasta já existe!");
      return;
    }
    try {
      const created = await createFolder({ name });
      if (created) setFolders(prev => [...prev, created]);
      setFolderName("");
      setCreatingFolder(false);
      notifySuccess("Pasta criada!");
    } catch {
      notifyError("Erro ao criar pasta");
    }
  };

  const removeFolder = (f: NoteFolderDatabaseRow) => {
    confirm({
      title: `Excluir a pasta "${f.name}"?`,
      message: 'As notas desta pasta não são apagadas: elas vão para "Sem pasta".',
      confirmLabel: "Excluir pasta",
      danger: true,
      onConfirm: async () => {
        try {
          await deleteFolder(f.id);
          setFolders(prev => prev.filter(x => x.id !== f.id));
          setNotes(prev => prev.map(n => (n.folder_id === f.id ? { ...n, folder_id: null } : n)));
          if (activeFolder === f.name) setActiveFolder(null);
          notifyInfo("Pasta removida!");
        } catch {
          notifyError("Erro ao excluir pasta");
        }
      },
    });
  };

  const activeFolderRow = activeFolder ? folders.find(f => f.name === activeFolder) ?? null : null;
  const openNote = (note: NoteDatabaseRow) => router.push({ pathname: "/notes/[id]", params: { id: note.id } });

  return (
    <Screen title="Notas" right={<IconButton icon="add" label="Nova nota" onPress={newNote} filled />}>
      <Input icon="search" placeholder="Pesquisar notas..." value={search} onChangeText={setSearch} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
        <FolderChip label="Todas" active={!activeFolder} onPress={() => setActiveFolder(null)} />
        {folders.map(f => (
          <FolderChip key={f.id} label={f.name} icon="folder-outline" active={activeFolder === f.name} onPress={() => setActiveFolder(activeFolder === f.name ? null : f.name)} />
        ))}
        <FolderChip label="Nova pasta" icon="add" onPress={() => setCreatingFolder(true)} />
      </ScrollView>
      {creatingFolder ? (
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <Input
              autoFocus
              placeholder="Nome da pasta..."
              value={folderName}
              onChangeText={setFolderName}
              onSubmitEditing={() => void addFolder()}
              onBlur={() => !folderName && setCreatingFolder(false)}
            />
          </View>
          <Button label="Criar" compact onPress={() => void addFolder()} disabled={!folderName.trim()} />
        </View>
      ) : null}
      {activeFolderRow ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Txt variant="caption" muted>
            Pasta: {activeFolderRow.name}
          </Txt>
          <Button label="Excluir pasta" variant="ghost" icon="trash-outline" compact onPress={() => removeFolder(activeFolderRow)} />
        </View>
      ) : null}

      {status === "loading" ? (
        <>
          {[0, 1, 2].map(i => (
            <View key={i} accessibilityLabel="Carregando notas" style={{ height: 88, borderRadius: 24, backgroundColor: theme.raised, opacity: 0.7 }} />
          ))}
        </>
      ) : status === "error" ? (
        <Card style={{ alignItems: "center", gap: 8, paddingVertical: 24 }}>
          <Ionicons name="cloud-offline-outline" size={28} color={theme.inkMuted} />
          <Txt variant="bodyStrong">Não deu para carregar suas notas</Txt>
          <Txt variant="caption" muted style={{ textAlign: "center" }}>
            Suas notas continuam salvas. Confira a internet e tente de novo.
          </Txt>
          <Button label="Tentar de novo" compact onPress={() => { setStatus("loading"); void reload(); }} />
        </Card>
      ) : notes.length === 0 ? (
        <Card>
          <EmptyState icon="document-text-outline" title="Nenhuma nota ainda" text="Comece criando sua primeira nota para organizar seus pensamentos." action={{ label: "Criar primeira nota", onPress: newNote, icon: "add" }} />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon="search-outline"
            title={query ? `Nada encontrado para "${search.trim()}"` : "Nenhuma nota nesta pasta"}
            text={query ? "Confira a escrita ou limpe a busca." : "Crie uma nota ou escolha outra pasta."}
            action={query ? { label: "Limpar busca", onPress: () => setSearch("") } : { label: "Nova nota", onPress: newNote, icon: "add" }}
          />
        </Card>
      ) : (
        <>
          {fixed.length > 0 ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name="pin" size={11} color={theme.accent} />
              <Marginalia>Fixadas</Marginalia>
            </View>
          ) : null}
          {fixed.map(note => (
            <NoteItem key={note.id} note={note} folder={folderNameOf(note)} onPress={() => openNote(note)} />
          ))}
          {fixed.length > 0 && others.length > 0 ? <Marginalia>Notas</Marginalia> : null}
          {others.map(note => (
            <NoteItem key={note.id} note={note} folder={folderNameOf(note)} onPress={() => openNote(note)} />
          ))}
        </>
      )}
    </Screen>
  );
}

function FolderChip({ label, icon, active, onPress }: { label: string; icon?: keyof typeof Ionicons.glyphMap; active?: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={{
        minHeight: 44,
        paddingHorizontal: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: active ? theme.primaryBorder : theme.border,
        backgroundColor: active ? theme.primarySoft : "transparent",
      }}
    >
      {icon ? <Ionicons name={icon} size={15} color={active ? theme.primaryInk : theme.inkMuted} /> : null}
      <Txt variant="label" color={active ? theme.primaryInk : theme.inkMuted}>
        {label}
      </Txt>
    </Pressable>
  );
}

function NoteItem({ note, folder, onPress }: { note: NoteDatabaseRow; folder: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Card onPress={onPress} style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Txt variant="h3" style={{ flex: 1 }} numberOfLines={1}>
          {note.title}
        </Txt>
        {note.fixed ? <Ionicons name="pin" size={12} color={theme.accent} /> : null}
      </View>
      <Txt variant="label" muted numberOfLines={1}>
        {notePreview(note.content) || "Escreva algo incrível..."}
      </Txt>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Txt variant="caption" muted style={{ fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1, textTransform: "uppercase" }}>
          {relativeDate(note.updated_at)}
        </Txt>
        <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, borderWidth: 1, borderColor: theme.border }}>
          <Txt variant="caption" muted style={{ fontFamily: fonts.bodyBold, fontSize: 10, textTransform: "uppercase" }}>
            {folder}
          </Txt>
        </View>
      </View>
    </Card>
  );
}
