import { Pressable } from '@effect/ui-native/kit';
import * as BlockMcpServersData from '@repo/design-system/ui/block-mcp-servers-data';
import type { McpServer } from '@repo/design-system/ui/block-mcp-servers-data';
import * as BlockMcpServersState from '@repo/design-system/ui/block-mcp-servers-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { switchControl } from '@repo/design-system/ui/native/switch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleX,
  Plug,
  RotateCw,
  TriangleAlert,
} from 'lucide';

type H = ThemedH<typeof BlockMcpServersState.BlockMcpServersMessage.Type>;

function statusLineNative(h: H, s: McpServer) {
  const { theme } = h.reads;
  const sub = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 13,
    lineHeight: 18,
    color: theme.fgMuted,
  };
  if (s.status === 'connected') {
    return h.view
      .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
      .children(
        icon(h, { icon: CircleCheck, size: 13, color: theme.successFg }),
        h.text.style({ ...sub, color: theme.successFg }).children('Connected'),
        h.text.style(sub).children(s.host),
      );
  }
  if (s.status === 'signin') {
    return h.view
      .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
      .children(
        icon(h, { icon: TriangleAlert, size: 13, color: theme.warningFg }),
        h.text.style({ ...sub, color: theme.warningFg }).children('Needs sign in'),
        h.text.style(sub).children(s.host),
      );
  }
  if (s.status === 'failed') {
    return h.view
      .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
      .children(
        icon(h, { icon: CircleX, size: 13, color: theme.errorFg }),
        h.text.style({ ...sub, color: theme.errorFg }).children('Could not connect'),
        h.text.style(sub).children(s.host),
      );
  }
  if (s.status === 'connecting') {
    return h.view
      .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
      .children(
        icon(h, { icon: RotateCw, size: 13, color: theme.fgMuted }),
        h.text.style(sub).children('Connecting'),
        h.text.style(sub).children(s.host),
      );
  }
  return h.view
    .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
    .children(h.text.style(sub).children(`Not connected  ${s.host}`));
}

const NATIVE_EMPTY_DETAIL_COPY: Readonly<globalThis.Record<string, string>> = {
  connecting: 'Connecting. Its tools appear here when it is ready.',
  signin: 'Sign in to see what this server can do.',
  failed: 'The server did not answer. Retry to ask again.',
};

export function renderNativeMcpServerRow(h: H, s: McpServer, open: boolean, left: number) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  const isOn = s.status === 'connected';
  const toneHex = nativeColor(BlockMcpServersData.MCP_TONE_HEX[s.tone]);
  const toneTint = nativeColor(BlockMcpServersData.MCP_TONE_TINT[s.tone]);
  const toolsOn = s.tools.filter((t) => t.on);
  const tokens = toolsOn.reduce((n, t) => n + t.tokens, 0);
  const label = BlockMcpServersData.mcpActionLabel(s.status);

  const bodyText = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 15,
    lineHeight: 20,
    color: theme.fg,
  };
  const smallMuted = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 13,
    lineHeight: 18,
    color: theme.fgMuted,
  };

  return h.view
    .key(`server-${s.id}`)
    .style({
      paddingVertical: 4,
      backgroundColor: s.status === 'connecting' ? theme.press : 'transparent',
      borderRadius: 12,
    })
    .children(
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 })
        .children(
          Pressable(h, {
            onPress: BlockMcpServersState.BlockMcpServersMessage.Open({ id: s.id }),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', s.name)
            .prop('accessibilityState', { expanded: open })
            .style({
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              minWidth: 0,
            })
            .children(
              h.view
                .style({
                  width: 28,
                  height: 28,
                  borderRadius: 8,
                  backgroundColor: toneTint,
                  alignItems: 'center',
                  justifyContent: 'center',
                })
                .children(
                  icon(h, {
                    icon: BlockMcpServersData.mcpAppIcon(s.appId),
                    size: 15,
                    color: toneHex,
                  }),
                ),
              h.view.style({ flex: 1, minWidth: 0, gap: 2 }).children(
                h.text
                  .prop('numberOfLines', 1)
                  .style({ ...bodyText, fontWeight: '500' })
                  .children(s.name),
                statusLineNative(h, s),
              ),
              isOn &&
                h.view.style({ alignItems: 'flex-end', gap: 2 }).children(
                  h.text.style(smallMuted).children(`${toolsOn.length} of ${s.tools.length} tools`),
                  h.text
                    .style({
                      ...smallMuted,
                      color: theme.fg,
                      fontWeight: '600',
                      fontVariant: ['tabular-nums'],
                    })
                    .children(
                      rollingNumber(h, {
                        key: `tok-${s.id}`,
                        text: BlockMcpServersData.fmtMcpInt(tokens),
                      }),
                      ' tokens',
                    ),
                ),
              icon(h, {
                icon: open ? ChevronUp : ChevronDown,
                size: 16,
                color: theme.fgMuted,
              }),
            ),
          (() => {
            if (!isOn) {
              return Pressable(h, {
                onPress:
                  s.status === 'connecting'
                    ? BlockMcpServersState.BlockMcpServersMessage.Cancel({ id: s.id })
                    : BlockMcpServersState.BlockMcpServersMessage.Act({ id: s.id }),
                props: { pressedStyle: { opacity: 0.85 } },
              })
                .key(`action-${s.id}`)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', `${label}: ${s.name}`)
                .style({ ...chrome.button.view, ...chrome.h9.view, ...chrome.outline.view })
                .children(
                  icon(h, {
                    icon: s.status === 'connecting' || s.status === 'failed' ? RotateCw : Plug,
                    size: 15,
                    color: theme.fg,
                  }),
                  h.text
                    .style({
                      ...chrome.button.text,
                      ...chrome.outline.text,
                      fontWeight: '600',
                    })
                    .children(label),
                );
            }
            if (!open) {
              return;
            }
            return Pressable(h, {
              onPress: BlockMcpServersState.BlockMcpServersMessage.Disconnect({ id: s.id }),
              props: { pressedStyle: { opacity: 0.8 } },
            })
              .key(`disconnect-${s.id}`)
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', `Disconnect ${s.name}`)
              .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.ghost.view })
              .children(
                h.text
                  .style({
                    ...chrome.button.text,
                    ...chrome.ghost.text,
                    fontWeight: '600',
                  })
                  .children('Disconnect'),
              );
          })(),
        ),
      open &&
        h.view
          .key(`detail-${s.id}`)
          .style({ paddingLeft: 40, paddingBottom: 10, gap: 6 })
          .children(
            isOn
              ? s.tools.map((t, i) => {
                  const blocked = !t.on && t.tokens > left;
                  return h.view
                    .key(`tool-${s.id}-${i}`)
                    .style({
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      paddingVertical: 6,
                    })
                    .children(
                      h.view
                        .style({ flex: 1, minWidth: 0, gap: 2 })
                        .children(
                          h.text.style(bodyText).children(t.name),
                          h.text.style(smallMuted).children(t.desc),
                        ),
                      h.view
                        .style({ flexDirection: 'row', alignItems: 'center', gap: 12 })
                        .children(
                          h.text
                            .style({ ...smallMuted, fontVariant: ['tabular-nums'] })
                            .children(String(t.tokens)),
                          switchControl(h, {
                            key: `tool-switch-${s.id}-${i}`,
                            checked: t.on,
                            disabled: blocked,
                            onCheckedChange: (on) =>
                              BlockMcpServersState.BlockMcpServersMessage.Toggle({
                                id: s.id,
                                index: i,
                                on,
                              }),
                            attrs: {
                              'aria-label': `${t.name}, ${t.tokens} tokens`,
                            },
                          }),
                        ),
                    );
                })
              : h.text
                  .style(smallMuted)
                  .children(
                    NATIVE_EMPTY_DETAIL_COPY[s.status] ??
                      'Connect this server to bring its tools back.',
                  ),
          ),
    );
}

export function renderNativeMcpAddForm(h: H, draft: string, draftHost: string) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  const labelStyle = {
    fontFamily: NativeTokens.nativeMetrics.fontFamily,
    fontSize: 14,
    fontWeight: '600' as const,
    color: theme.fg,
  };
  return h.view
    .key('add-form')
    .style({
      marginHorizontal: 16,
      marginBottom: 14,
      marginTop: 12,
      padding: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.line,
      gap: 12,
    })
    .children(
      h.view.style({ gap: 6 }).children(
        h.text.style(labelStyle).children('Server name'),
        input(h, {})
          .prop('placeholder', 'Lab results')
          .prop('accessibilityLabel', 'Server name')
          .prop('value', draft)
          .on('input', ({ value }) => BlockMcpServersState.BlockMcpServersMessage.Draft({ value })),
      ),
      h.view.style({ gap: 6 }).children(
        h.text.style(labelStyle).children('Where it runs'),
        h.view.style({ flexDirection: 'row', gap: 6 }).children(
          ['Hosted', 'On this computer'].map((v) => {
            const active = v === draftHost;
            return Pressable(h, {
              onPress: BlockMcpServersState.BlockMcpServersMessage.DraftHost({ value: v }),
              props: { pressedStyle: { opacity: 0.85 } },
            })
              .key(`host-${v}`)
              .prop('accessible', true)
              .prop('accessibilityRole', 'radio')
              .prop('accessibilityLabel', v)
              .prop('accessibilityState', { checked: active })
              .style({
                height: 34,
                paddingHorizontal: 14,
                borderRadius: 999,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: active ? theme.press : 'transparent',
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 14,
                    fontWeight: '500',
                    color: active ? theme.fg : theme.fgMuted,
                  })
                  .children(v),
              );
          }),
        ),
      ),
      h.view.style({ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }).children(
        Pressable(h, {
          onPress: BlockMcpServersState.BlockMcpServersMessage.AddClose(),
          props: { pressedStyle: { opacity: 0.8 } },
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', 'Cancel')
          .style({ ...chrome.button.view, ...chrome.h9.view, ...chrome.ghost.view })
          .children(
            h.text
              .style({ ...chrome.button.text, ...chrome.ghost.text, fontWeight: '600' })
              .children('Cancel'),
          ),
        Pressable(h, {
          onPress: BlockMcpServersState.BlockMcpServersMessage.AddSubmit(),
          props: { pressedStyle: { opacity: 0.9 } },
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', 'Connect server')
          .style({ ...chrome.button.view, ...chrome.h9.view, ...chrome.primary.view })
          .children(
            h.text
              .style({ ...chrome.button.text, ...chrome.primary.text, fontWeight: '600' })
              .children('Connect server'),
          ),
      ),
    );
}
