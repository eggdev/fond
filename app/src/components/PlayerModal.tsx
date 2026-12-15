import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeepAwake } from "expo-keep-awake";
import { StatusBar } from "expo-status-bar";
import * as Haptics from "expo-haptics";
import { WebView } from "react-native-webview";
import { TAILSCALE_UNREACHABLE_HINT } from "../api";
import { COLORS, RADII, SPACING } from "../theme";

function KeepAwakeGuard() {
  useKeepAwake("fond-workout-player");
  return null;
}

export function PlayerModal({
  visible,
  apiOrigin,
  dayId,
  profileId,
  programId,
  title,
  initialPelotonMode,
  onClose,
}: {
  visible: boolean;
  apiOrigin: string;
  dayId: string | null;
  profileId?: string | null;
  programId?: string | null;
  title?: string;
  initialPelotonMode: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [pelotonMode, setPelotonMode] = useState(initialPelotonMode);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    setPelotonMode(initialPelotonMode);
    setErrorMsg(null);
    setLoading(true);
  }, [initialPelotonMode, dayId, profileId, programId, visible]);

  const url = useMemo(() => {
    if (!dayId) return null;
    const params = new URLSearchParams();
    if (profileId) params.set("profile", profileId);
    if (programId) params.set("program", programId);
    if (pelotonMode) params.set("mode", "peloton");
    const qs = params.toString();
    return `${apiOrigin}/player/${encodeURIComponent(dayId)}.html${qs ? `?${qs}` : ""}`;
  }, [apiOrigin, dayId, profileId, programId, pelotonMode]);

  const togglePeloton = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setErrorMsg(null);
    setLoading(true);
    setPelotonMode((prev) => !prev);
  };

  return (
    <Modal
      visible={visible && Boolean(url)}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      {visible ? <KeepAwakeGuard /> : null}
      {visible ? <StatusBar style="light" /> : null}
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.topBar}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close player"
            style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.75 }]}
          >
            <Text style={styles.closeText}>Close</Text>
          </Pressable>

          <View style={styles.titleWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {title || "Workout Player"}
            </Text>
            <Text style={styles.subTitle} numberOfLines={1}>
              {pelotonMode ? "Peloton Saddle Mode · Screen Awake" : "Follow-Along · Screen Awake"}
            </Text>
          </View>

          <Pressable
            onPress={togglePeloton}
            accessibilityRole="button"
            accessibilityLabel="Toggle Peloton saddle mode"
            style={({ pressed }) => [
              styles.pelotonBtn,
              pelotonMode && styles.pelotonBtnActive,
              pressed && { opacity: 0.8 },
            ]}
          >
            <Text style={[styles.pelotonText, pelotonMode && styles.pelotonTextActive]}>
              {pelotonMode ? "Standard" : "Peloton"}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.webWrap, { paddingBottom: insets.bottom }]}>
          {errorMsg ? (
            <View style={styles.errorState}>
              <Text style={styles.errorTitle}>Could not load workout player</Text>
              <Text style={styles.errorBody}>{errorMsg}</Text>
              <Pressable
                onPress={() => {
                  setErrorMsg(null);
                  setLoading(true);
                  setReloadNonce((n) => n + 1);
                }}
                style={styles.retryBtn}
              >
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : url ? (
            <WebView
              key={`${url}-${reloadNonce}`}
              source={{ uri: url }}
              style={styles.webview}
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
              javaScriptEnabled
              domStorageEnabled
              onLoadStart={() => setLoading(true)}
              onLoadEnd={() => setLoading(false)}
              onError={(e) => {
                setLoading(false);
                setErrorMsg(e.nativeEvent.description || TAILSCALE_UNREACHABLE_HINT);
              }}
              onHttpError={(e) => {
                if (e.nativeEvent.statusCode >= 400) {
                  setLoading(false);
                  setErrorMsg(`Player returned HTTP ${e.nativeEvent.statusCode}.`);
                }
              }}
            />
          ) : null}

          {loading && !errorMsg ? (
            <View style={styles.loaderOverlay} pointerEvents="none">
              <ActivityIndicator size="large" color={COLORS.accent} />
              <Text style={styles.loaderText}>Loading session…</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surfaceDark,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(246, 244, 239, 0.12)",
    gap: SPACING.sm,
  },
  closeBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(246, 244, 239, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: {
    color: COLORS.bg,
    fontSize: 13.5,
    fontWeight: "600",
  },
  titleWrap: {
    flex: 1,
    alignItems: "center",
  },
  title: {
    color: COLORS.bg,
    fontSize: 14.5,
    fontWeight: "700",
  },
  subTitle: {
    color: "rgba(246, 244, 239, 0.65)",
    fontSize: 11,
    marginTop: 1,
  },
  pelotonBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: "rgba(246, 244, 239, 0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  pelotonBtnActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  pelotonText: {
    color: COLORS.bg,
    fontSize: 13,
    fontWeight: "600",
  },
  pelotonTextActive: {
    color: COLORS.white,
  },
  webWrap: {
    flex: 1,
    backgroundColor: COLORS.surfaceDark,
  },
  webview: {
    flex: 1,
    backgroundColor: COLORS.surfaceDark,
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(28, 25, 23, 0.85)",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loaderText: {
    color: COLORS.bg,
    fontSize: 14,
    fontWeight: "500",
  },
  errorState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: SPACING.xxl,
    gap: SPACING.md,
  },
  errorTitle: {
    color: COLORS.bg,
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  errorBody: {
    color: "rgba(246, 244, 239, 0.72)",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  retryBtn: {
    marginTop: SPACING.sm,
    minHeight: 44,
    paddingHorizontal: 22,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  retryText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "600",
  },
});
