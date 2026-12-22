// Pop-up de confirmação do Ascend (no lugar do confirm() do navegador).
//
// Uso direto (controlado):
//   <ConfirmSheet visible={open} title="Excluir tarefa?" message="Não dá para desfazer."
//     confirmLabel="Excluir tarefa" danger onConfirm={apagar} onCancel={() => setOpen(false)} />
// Uso imperativo, sem estado na tela:
//   import { confirm } from "@/lib/confirm";
//   confirm({ title: "Excluir tarefa?", message: "...", confirmLabel: "Excluir tarefa", danger: true, onConfirm: apagar });
// Props: title, message?, confirmLabel? ("Confirmar"), cancelLabel? ("Cancelar"; null = só um botão),
// danger? (botão vermelho), onConfirm, onCancel. Fechar no X ou fora do pop-up conta como cancelar.
// O Alert.alert de "@/lib/alert" já usa este pop-up na web, então as telas atuais não precisam mudar.
import { useEffect, useState } from "react";
import { View } from "react-native";
import { setConfirmListener, type ConfirmOptions } from "@/lib/confirm";
import { Button, Sheet, Txt } from "./ui";

type Props = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string | null;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmSheet({ visible, title, message, confirmLabel = "Confirmar", cancelLabel = "Cancelar", danger, onConfirm, onCancel }: Props) {
  return (
    <Sheet visible={visible} onClose={onCancel} title={title}>
      {message ? (
        <Txt variant="body" muted>
          {message}
        </Txt>
      ) : null}
      <View style={{ gap: 10, paddingTop: 4 }}>
        <Button label={confirmLabel} variant={danger ? "danger" : "primary"} onPress={onConfirm} />
        {cancelLabel === null ? null : <Button label={cancelLabel} variant="ghost" onPress={onCancel} />}
      </View>
    </Sheet>
  );
}

// Montado uma vez no _layout: atende todos os confirm() do app.
export function ConfirmHost() {
  const [current, setCurrent] = useState<ConfirmOptions | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setConfirmListener(options => {
      setCurrent(options);
      setVisible(true);
    });
    return () => setConfirmListener(null);
  }, []);

  const finish = (run?: () => void | Promise<void>) => {
    setVisible(false);
    void run?.();
  };

  if (!current) return null;
  return (
    <ConfirmSheet
      visible={visible}
      title={current.title}
      message={current.message}
      confirmLabel={current.confirmLabel}
      cancelLabel={current.cancelLabel}
      danger={current.danger}
      onConfirm={() => finish(current.onConfirm)}
      onCancel={() => finish(current.onCancel)}
    />
  );
}
