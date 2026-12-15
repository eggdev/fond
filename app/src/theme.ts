import { Platform, type TextStyle, type ViewStyle } from "react-native";

export const COLORS = {
  bg: "#f6f4ef",
  card: "#ffffff",
  surface: "#eeebe4",
  surfaceDark: "#1c1917",
  ink: "#1c1917",
  inkSoft: "#3a3530",
  muted: "#645e58",
  mutedLight: "#8a837b",
  accent: "#c2522d",
  accentSoft: "rgba(194, 82, 45, 0.11)",
  accentBorder: "rgba(194, 82, 45, 0.28)",
  pine: "#1f6f54",
  pineSoft: "rgba(31, 111, 84, 0.11)",
  pineBorder: "rgba(31, 111, 84, 0.28)",
  amber: "#b45309",
  amberSoft: "rgba(180, 83, 9, 0.11)",
  amberBorder: "rgba(180, 83, 9, 0.28)",
  danger: "#b91c1c",
  dangerSoft: "rgba(185, 28, 28, 0.10)",
  dangerBorder: "rgba(185, 28, 28, 0.28)",
  border: "rgba(28, 25, 23, 0.09)",
  borderStrong: "rgba(28, 25, 23, 0.16)",
  white: "#ffffff",
  overlay: "rgba(28, 25, 23, 0.45)",
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const TABULAR_NUMS: TextStyle = {
  fontVariant: ["tabular-nums"],
};

export const CARD_SHADOW: ViewStyle = Platform.select<ViewStyle>({
  ios: {
    shadowColor: "#1c1917",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
  },
  android: {
    elevation: 2,
  },
  default: {},
}) ?? {};

export const KICKER_TEXT: TextStyle = {
  fontSize: 11,
  fontWeight: "700",
  letterSpacing: 0.85,
  textTransform: "uppercase",
  color: COLORS.muted,
};
