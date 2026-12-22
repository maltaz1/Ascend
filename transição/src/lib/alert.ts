import { Alert as NativeAlert, Platform, type AlertButton } from "react-native";
import { confirm } from "./confirm";

// No react-native-web o Alert.alert não faz nada, então confirmações como "Excluir tarefa"
// e "Sair do treino" ficavam sem resposta. Na web usamos o pop-up do Ascend (ConfirmHost);
// no celular continua o Alert nativo. O botão principal usa o texto que a tela deu ("Excluir").
function webAlert(title: string, message?: string, buttons?: AlertButton[]) {
  const cancel = buttons?.find(button => button.style === "cancel");
  const action = buttons?.find(button => button.style !== "cancel");
  confirm({
    title,
    message,
    confirmLabel: action?.text ?? "OK",
    cancelLabel: action ? (cancel?.text ?? "Cancelar") : null,
    danger: action?.style === "destructive",
    onConfirm: () => action?.onPress?.(),
    onCancel: () => cancel?.onPress?.(),
  });
}

export const Alert = {
  alert: Platform.OS === "web" ? webAlert : (...args: Parameters<typeof NativeAlert.alert>) => NativeAlert.alert(...args),
};
