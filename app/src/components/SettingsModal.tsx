import { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import * as Haptics from "expo-haptics";
import {
  createBlueprintApi,
  getDefaultApiOrigin,
  LOCAL_API_ORIGIN,
  normalizeOrigin,
  TAILNET_API_ORIGIN,
} from "../api";
import { COLORS, KICKER_TEXT, RADII, SPACING } from "../theme";
import { Badge, Button, Card } from "./Primitives";
import { SheetModal } from "./SheetModal";

export function SettingsModal({
  visible,
  currentOrigin,
  isCustomOrigin,
  serverStatus = "unknown",
  onClose,
  onSaveOrigin,
}: {
  visible: boolean;
  currentOrigin: string;
  isCustomOrigin: boolean;
  serverStatus?: "unknown" | "online" | "offline";
  onClose: () => void;
  onSaveOrigin: (origin: string | null) => Promise<void>;
}) {
  const [draftOrigin, setDraftOrigin] = useState(currentOrigin);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (visible) {
      setDraftOrigin(currentOrigin);
      setStatus(null);
    }
  }, [visible, currentOrigin]);

  const handleTest = async (originToTest?: string) => {
    const clean = normalizeOrigin(originToTest ?? draftOrigin);
    if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
      setStatus({ ok: false, message: "Enter a full URL starting with https:// or http://" });
      return;
    }
    setTesting(true);
    setStatus(null);
    try {
      const client = createBlueprintApi(clean);
      const res = await client.health();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setStatus({
        ok: true,
        message: `Connected (${res.service || "fond-blueprint"})`,
      });
    } catch (err) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setStatus({
        ok: false,
        message: err instanceof Error ? err.message : "Connection failed",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    const clean = normalizeOrigin(draftOrigin);
    if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
      setStatus({ ok: false, message: "Enter a full URL starting with https:// or http://" });
      return;
    }
    setSaving(true);
    try {
      const def = getDefaultApiOrigin();
      await onSaveOrigin(clean === def ? null : clean);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      await onSaveOrigin(null);
      setDraftOrigin(getDefaultApiOrigin());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const liveBadge =
    serverStatus === "online"
      ? { label: "Online", tone: "pine" as const }
      : serverStatus === "offline"
      ? { label: "Unreachable", tone: "danger" as const }
      : { label: "Checking", tone: "amber" as const };

  return (
    <SheetModal
      visible={visible}
      onClose={onClose}
      kicker="Connection"
      title="Fond Blueprint Server"
    >
      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={KICKER_TEXT}>Connection Status</Text>
          <View style={styles.badgeRow}>
            <Badge label={liveBadge.label} tone={liveBadge.tone} />
            <Badge
              label={isCustomOrigin ? "Custom" : "Default"}
              tone={isCustomOrigin ? "amber" : "neutral"}
            />
          </View>
        </View>

        <View style={styles.urlSummary}>
          <Text style={styles.urlSummaryLabel}>Tailnet HTTPS URL</Text>
          <Text style={styles.urlSummaryValue} selectable>
            {TAILNET_API_ORIGIN}
          </Text>
        </View>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Active Server Origin</Text>
          <TextInput
            value={draftOrigin}
            onChangeText={setDraftOrigin}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder={TAILNET_API_ORIGIN}
            placeholderTextColor={COLORS.mutedLight}
            style={styles.input}
          />
        </View>

        <View style={styles.presetRow}>
          <Button
            label="Tailnet Prod"
            variant="soft"
            compact
            onPress={() => {
              setDraftOrigin(TAILNET_API_ORIGIN);
              setStatus(null);
            }}
          />
          <Button
            label="Local Simulator"
            variant="soft"
            compact
            onPress={() => {
              setDraftOrigin(LOCAL_API_ORIGIN);
              setStatus(null);
            }}
          />
        </View>

        {status ? (
          <View
            style={[
              styles.statusBox,
              status.ok ? styles.statusOk : styles.statusErr,
            ]}
          >
            <Text style={[styles.statusText, { color: status.ok ? COLORS.pine : COLORS.danger }]}>
              {status.message}
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <Button
            label="Test Connection"
            variant="outline"
            onPress={() => void handleTest()}
            loading={testing}
            style={{ flex: 1 }}
          />
          <Button
            label="Save & Reload"
            variant="primary"
            onPress={() => void handleSave()}
            loading={saving}
            style={{ flex: 1 }}
          />
        </View>

        {isCustomOrigin ? (
          <Button
            label="Reset to Default"
            variant="soft"
            onPress={() => void handleReset()}
            fullWidth
          />
        ) : null}
      </Card>

      <Card style={styles.tipCard}>
        <Text style={[KICKER_TEXT, { color: COLORS.amber }]}>Tailscale Troubleshooting</Text>
        <Text style={styles.tipBody}>
          If unreachable on iPhone, open the Tailscale app and check that your device is connected
          and not expired (tap Reauthenticate if prompted). Switch to Local Simulator only when
          testing against a local server on your Mac.
        </Text>
      </Card>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: SPACING.md,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  badgeRow: {
    flexDirection: "row",
    gap: 6,
  },
  urlSummary: {
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: 2,
  },
  urlSummaryLabel: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  urlSummaryValue: {
    fontSize: 13.5,
    fontWeight: "600",
    color: COLORS.ink,
  },
  field: {
    gap: 5,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.muted,
  },
  input: {
    minHeight: 46,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 12,
    fontSize: 15,
    color: COLORS.ink,
  },
  presetRow: {
    flexDirection: "row",
    gap: SPACING.sm,
    flexWrap: "wrap",
  },
  statusBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 10,
  },
  statusOk: {
    backgroundColor: COLORS.pineSoft,
    borderColor: COLORS.pineBorder,
  },
  statusErr: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: COLORS.dangerBorder,
  },
  statusText: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  actions: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  tipCard: {
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amberBorder,
    gap: 6,
  },
  tipBody: {
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.ink,
  },
});
