// Fila de pedidos de confirmação. Quem desenha o pop-up é o <ConfirmHost /> (montado no _layout).
export type ConfirmOptions = {
  title: string;
  message?: string;
  /** Verbo do botão principal, ex.: "Excluir tarefa". Padrão: "Confirmar". */
  confirmLabel?: string;
  /** Padrão: "Cancelar". Use cancelLabel: null para esconder (aviso só com "OK"). */
  cancelLabel?: string | null;
  /** Botão principal vermelho (exclusão, ação irreversível). */
  danger?: boolean;
  onConfirm?: () => void | Promise<void>;
  onCancel?: () => void;
};

type Listener = (options: ConfirmOptions) => void;
let listener: Listener | null = null;
let open = false;

export function setConfirmListener(next: Listener | null): void {
  listener = next;
}

/** Abre o pop-up de confirmação do Ascend. Sem host montado, cai no confirm() do navegador. */
export function confirm(options: ConfirmOptions): void {
  if (listener) {
    // Só um pop-up por vez: o segundo pedido é ignorado, não troca o primeiro em silêncio.
    if (open) return;
    open = true;
    const done = <A extends unknown[]>(fn?: (...a: A) => void | Promise<void>) => (...a: A) => {
      if (!open) return; // toque duplo
      open = false;
      return fn?.(...a);
    };
    options = { ...options, onConfirm: done(options.onConfirm), onCancel: done(options.onCancel) };
    listener(options);
    return;
  }
  const text = options.message ? `${options.title}\n\n${options.message}` : options.title;
  if (options.cancelLabel === null) {
    window.alert(text);
    void options.onConfirm?.();
  } else if (window.confirm(text)) void options.onConfirm?.();
  else options.onCancel?.();
}
