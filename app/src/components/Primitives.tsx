import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { CARD_SHADOW, COLORS, RADII, SPACING, TABULAR_NUMS } from "../theme";

export function Card({
  children,
  style,
  tight = false,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tight?: boolean;
}) {
  return (
    <View style={[styles.card, tight && styles.cardTight, style]}>{children}</View>
  );
}

export type BadgeTone = "neutral" | "accent" | "pine" | "amber" | "danger";

export function Badge({
  label,
  tone = "neutral",
  numeric = false,
  style,
}: {
  label: string;
  tone?: BadgeTone;
  numeric?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = BADGE_STYLES[tone];
  return (
    <View style={[styles.badge, palette.bg, style]}>
      <Text
        style={[styles.badgeText, palette.text, numeric && TABULAR_NUMS]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

export type ButtonVariant =
  | "primary"
  | "pine"
  | "ink"
  | "soft"
  | "outline"
  | "kept"
  | "dangerSoft";

export function Button({
  label,
  onPress,
  variant = "outline",
  disabled = false,
  loading = false,
  compact = false,
  fullWidth = false,
  style,
  textStyle,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const palette = BUTTON_STYLES[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.btn,
        compact && styles.btnCompact,
        fullWidth && styles.btnFull,
        palette.bg,
        (disabled || loading) && styles.btnDisabled,
        pressed && !disabled && !loading && styles.btnPressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={palette.text.color as string}
        />
      ) : (
        <Text
          style={[
            styles.btnText,
            compact && styles.btnTextCompact,
            palette.text,
            textStyle,
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function ProgressBar({
  percent,
  tone = "pine",
  height = 6,
  style,
}: {
  percent: number;
  tone?: "pine" | "accent" | "amber";
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const fillColor =
    tone === "accent" ? COLORS.accent : tone === "amber" ? COLORS.amber : COLORS.pine;
  return (
    <View style={[styles.progressTrack, { height, borderRadius: height / 2 }, style]}>
      <View
        style={[
          styles.progressFill,
          { width: `${clamped}%`, backgroundColor: fillColor, borderRadius: height / 2 },
        ]}
      />
    </View>
  );
}

export function ErrorBanner({
  message,
  onRetry,
  onOpenSettings,
}: {
  message: string;
  onRetry?: () => void;
  onOpenSettings?: () => void;
}) {
  return (
    <View style={styles.banner}>
      <Text style={styles.bannerText}>{message}</Text>
      <View style={styles.bannerActions}>
        {onRetry ? (
          <Button label="Retry" onPress={onRetry} variant="outline" compact />
        ) : null}
        {onOpenSettings ? (
          <Button label="Server Settings" onPress={onOpenSettings} variant="soft" compact />
        ) : null}
      </View>
    </View>
  );
}

const BADGE_STYLES: Record<BadgeTone, { bg: ViewStyle; text: TextStyle }> = {
  neutral: {
    bg: { backgroundColor: COLORS.surface, borderColor: COLORS.border },
    text: { color: COLORS.inkSoft },
  },
  accent: {
    bg: { backgroundColor: COLORS.accentSoft, borderColor: COLORS.accentBorder },
    text: { color: COLORS.accent },
  },
  pine: {
    bg: { backgroundColor: COLORS.pineSoft, borderColor: COLORS.pineBorder },
    text: { color: COLORS.pine },
  },
  amber: {
    bg: { backgroundColor: COLORS.amberSoft, borderColor: COLORS.amberBorder },
    text: { color: COLORS.amber },
  },
  danger: {
    bg: { backgroundColor: COLORS.dangerSoft, borderColor: COLORS.dangerBorder },
    text: { color: COLORS.danger },
  },
};

const BUTTON_STYLES: Record<ButtonVariant, { bg: ViewStyle; text: TextStyle }> = {
  primary: {
    bg: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
    text: { color: COLORS.white },
  },
  pine: {
    bg: { backgroundColor: COLORS.pine, borderColor: COLORS.pine },
    text: { color: COLORS.white },
  },
  ink: {
    bg: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
    text: { color: COLORS.white },
  },
  soft: {
    bg: { backgroundColor: COLORS.surface, borderColor: COLORS.border },
    text: { color: COLORS.ink },
  },
  outline: {
    bg: { backgroundColor: COLORS.card, borderColor: COLORS.borderStrong },
    text: { color: COLORS.ink },
  },
  kept: {
    bg: { backgroundColor: COLORS.pineSoft, borderColor: COLORS.pineBorder },
    text: { color: COLORS.pine },
  },
  dangerSoft: {
    bg: { backgroundColor: COLORS.dangerSoft, borderColor: COLORS.dangerBorder },
    text: { color: COLORS.danger },
  },
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    ...CARD_SHADOW,
  },
  cardTight: {
    padding: SPACING.md,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: "600",
  },
  btn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  btnCompact: {
    minHeight: 36,
    paddingHorizontal: 11,
    borderRadius: RADII.sm + 2,
  },
  btnFull: {
    width: "100%",
  },
  btnDisabled: {
    opacity: 0.55,
  },
  btnPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.985 }],
  },
  btnText: {
    fontSize: 14,
    fontWeight: "600",
  },
  btnTextCompact: {
    fontSize: 13,
  },
  progressTrack: {
    width: "100%",
    backgroundColor: COLORS.surface,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
  },
  banner: {
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amberBorder,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  bannerText: {
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.ink,
  },
  bannerActions: {
    flexDirection: "row",
    gap: SPACING.sm,
    flexWrap: "wrap",
  },
});
