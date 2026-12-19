import { Children, useState, type ReactNode } from "react";
import { useWindowDimensions, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";

// Telas maiores que o celular (tablet e computador): a barra de baixo vira menu lateral
// e o conteúdo ganha largura máxima, colunas e mais respiro.
export const SIDEBAR_WIDTH = 236;
const TABLET_MIN = 768;
const DESKTOP_MIN = 1024;

export function useLayout() {
  const { width, height } = useWindowDimensions();
  const desktop = width >= DESKTOP_MIN;
  const wide = width >= TABLET_MIN;
  const sidebar = desktop ? SIDEBAR_WIDTH : 0;
  return {
    width,
    height,
    wide,
    desktop,
    sidebar,
    /** Largura sobrando para o conteúdo, já sem o menu lateral. */
    content: width - sidebar,
    /** Largura máxima da coluna de conteúdo. */
    maxWidth: desktop ? 1180 : 940,
    pad: wide ? 32 : 14,
    gap: wide ? 24 : 16,
  };
}

/** Duas colunas lado a lado em tela larga (ex.: calendário + lista); empilha no celular. */
export function Columns({
  children,
  ratio = [1, 1],
  gap = 24,
  style,
}: {
  children: ReactNode;
  ratio?: [number, number];
  gap?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { wide } = useLayout();
  const items = Children.toArray(children);
  if (!wide) return <View style={[{ gap: 16 }, style]}>{items}</View>;
  return (
    <View style={[{ flexDirection: "row", alignItems: "flex-start", gap }, style]}>
      {items.map((child, i) => (
        <View key={i} style={{ flex: ratio[i] ?? 1, minWidth: 0, gap: 16 }}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** Grade que escolhe sozinha quantas colunas cabem (cada item com pelo menos `min` de largura). */
export function Grid({ children, min = 320, gap = 14, style }: { children: ReactNode; min?: number; gap?: number; style?: StyleProp<ViewStyle> }) {
  const [width, setWidth] = useState(0);
  const items = Children.toArray(children);
  const cols = width > 0 ? Math.max(1, Math.min(items.length || 1, Math.floor((width + gap) / (min + gap)))) : 1;
  const itemWidth = width > 0 ? (width - gap * (cols - 1)) / cols : undefined;
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.floor(e.nativeEvent.layout.width));
  return (
    <View onLayout={onLayout} style={[{ flexDirection: "row", flexWrap: "wrap", gap }, style]}>
      {items.map((child, i) => (
        <View key={i} style={{ width: itemWidth ?? "100%", minWidth: 0 }}>
          {child}
        </View>
      ))}
    </View>
  );
}
