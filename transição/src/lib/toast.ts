export type ToastType = "success" | "error" | "warning" | "info";

export type Toast = {
  id: number;
  type: ToastType;
  title: string;
  description?: string;
  duration: number;
};

type Listener = (toast: Toast) => void;

const listeners = new Set<Listener>();
let nextId = 1;

export function showToast(toast: Omit<Toast, "id">): void {
  const full = { ...toast, id: nextId++ };
  listeners.forEach(listener => listener(full));
}

export function subscribeToasts(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Pop-ups (Sheet) abertos. Enquanto houver um, os avisos aparecem dentro dele e o ToastHost
// do topo fica quieto, para o mesmo aviso não surgir duas vezes (nem borrado atrás do pop-up).
let overlays = 0;
const overlayListeners = new Set<() => void>();

export function registerOverlay(): () => void {
  overlays += 1;
  overlayListeners.forEach(l => l());
  return () => {
    overlays -= 1;
    overlayListeners.forEach(l => l());
  };
}

export function hasOverlay(): boolean {
  return overlays > 0;
}

export function subscribeOverlay(listener: () => void): () => void {
  overlayListeners.add(listener);
  return () => overlayListeners.delete(listener);
}
