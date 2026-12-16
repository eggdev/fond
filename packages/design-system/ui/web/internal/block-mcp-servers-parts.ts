import * as BlockMcpServersData from '@repo/design-system/ui/block-mcp-servers-data';
import type { McpServer } from '@repo/design-system/ui/block-mcp-servers-data';
import * as BlockMcpServersState from '@repo/design-system/ui/block-mcp-servers-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockMcpServersWeb as web } from '@repo/design-system/ui/web/internal/block-mcp-servers.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import {
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleX,
  Plug,
  RotateCw,
  TriangleAlert,
} from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type H = Html.H<typeof BlockMcpServersState.BlockMcpServersMessage.Type>;

function statusLine(h: H, s: McpServer) {
  const host = h.span.class(css(web.mutedInk)).children(s.host);
  if (s.status === 'connected') {
    return h.p
      .class(css(web.statusLine))
      .children(
        icon(h, { icon: CircleCheck, size: 14, className: css(web.okInk) }),
        h.span.class(css(web.okInk)).children('Connected'),
        host,
      );
  }
  if (s.status === 'signin') {
    return h.p
      .class(css(web.statusLine))
      .children(
        icon(h, { icon: TriangleAlert, size: 14, className: css(web.warnInk) }),
        h.span.class(css(web.warnInk)).children('Needs sign in'),
        host,
      );
  }
  if (s.status === 'failed') {
    return h.p
      .class(css(web.statusLine))
      .children(
        icon(h, { icon: CircleX, size: 14, className: css(web.errInk) }),
        h.span.class(css(web.errInk)).children('Could not connect'),
        host,
      );
  }
  if (s.status === 'connecting') {
    return h.p
      .class(css(web.statusLine))
      .children(
        icon(h, { icon: RotateCw, size: 14, className: css(web.mutedInk) }),
        h.span.class(css(web.mutedInk)).children('Connecting'),
        host,
      );
  }
  return h.p
    .class(css(web.statusLine))
    .children(h.span.class(css(web.mutedInk)).children('Not connected'), host);
}

const EMPTY_DETAIL_COPY: Readonly<globalThis.Record<string, string>> = {
  connecting: 'Connecting. Its tools appear here when it is ready.',
  signin: 'Sign in to see what this server can do.',
  failed: 'The server did not answer. Retry to ask again.',
};

export function renderMcpServerRow(
  h: H,
  s: McpServer,
  open: boolean,
  left: number,
  onEscape: (e: {
    readonly key: string;
  }) => typeof BlockMcpServersState.BlockMcpServersMessage.Type | undefined,
) {
  const isOn = s.status === 'connected';
  const toneHex = BlockMcpServersData.MCP_TONE_HEX[s.tone];
  const toneTint = BlockMcpServersData.MCP_TONE_TINT[s.tone];
  const toolsOn = s.tools.filter((t) => t.on);
  const tokens = toolsOn.reduce((n, t) => n + t.tokens, 0);
  const detailId = `mcp-detail-${s.id}`;
  const label = BlockMcpServersData.mcpActionLabel(s.status);

  return h.li.key(`server-${s.id}`).children(
    h.div.class(css(web.rowWrap, s.status === 'connecting' && web.rowBusy)).children(
      s.status === 'connecting'
        ? h.span.attr('aria-hidden', 'true').class(css(web.busyBar)).style({ background: toneHex })
        : '',
      h.button
        .attr('type', 'button')
        .attr('aria-expanded', open ? 'true' : 'false')
        .attr('aria-controls', detailId)
        .class(css(blockChromeWeb.buttonReset, blockChromeWeb.interactive, web.rowTrigger))
        .on('click', BlockMcpServersState.BlockMcpServersMessage.Open({ id: s.id }))
        .on('keydown', onEscape, { preventDefault: false })
        .children(
          h.span
            .class(css(web.appTile))
            .style({ background: toneTint, color: toneHex })
            .attr('aria-hidden', 'true')
            .children(icon(h, { icon: BlockMcpServersData.mcpAppIcon(s.appId), size: 15 })),
          h.span
            .class(css(web.rowLead))
            .children(h.span.class(css(web.rowName)).children(s.name), statusLine(h, s)),
          isOn
            ? h.span.class(css(web.rowStats)).children(
                h.span.children(`${toolsOn.length} of ${s.tools.length} tools`),
                h.span.class(css(web.rowTokens)).children(
                  rollingNumber(h, {
                    key: `tok-${s.id}`,
                    text: BlockMcpServersData.fmtMcpInt(tokens),
                  }),
                  ' tokens',
                ),
              )
            : '',
          icon(h, {
            icon: open ? ChevronUp : ChevronDown,
            size: 16,
            className: css(web.mutedInk),
          }),
        ),
      (() => {
        if (!isOn) {
          return button(h, {
            variant: 'outline',
            onPress:
              s.status === 'connecting'
                ? BlockMcpServersState.BlockMcpServersMessage.Cancel({ id: s.id })
                : BlockMcpServersState.BlockMcpServersMessage.Act({ id: s.id }),
            className: css(web.actionBtn),
          })
            .key(`action-${s.id}`)
            .attr('aria-label', `${label}: ${s.name}`)
            .on('keydown', onEscape, { preventDefault: false })
            .children(
              icon(h, {
                icon: s.status === 'connecting' || s.status === 'failed' ? RotateCw : Plug,
                size: 16,
              }),
              label,
            );
        }
        if (!open) {
          return '';
        }
        return button(h, {
          variant: 'ghost',
          onPress: BlockMcpServersState.BlockMcpServersMessage.Disconnect({ id: s.id }),
          className: css(web.compactBtn, blockChrome.h8),
        })
          .key(`disconnect-${s.id}`)
          .attr('aria-label', `Disconnect ${s.name}`)
          .on('keydown', onEscape, { preventDefault: false })
          .children('Disconnect');
      })(),
    ),
    open
      ? h.div
          .key(`detail-${s.id}`)
          .attr('id', detailId)
          .class(css(web.detailWrap))
          .children(
            isOn
              ? h.ul
                  .attr('aria-label', `${s.name} tools`)
                  .class(css(web.toolList))
                  .children(
                    s.tools.map((t, i) => {
                      const blocked = !t.on && t.tokens > left;
                      return h.li
                        .key(`tool-${s.id}-${i}`)
                        .class(css(web.toolRow))
                        .children(
                          h.div
                            .class(css(web.toolLead))
                            .children(
                              h.p.class(css(web.toolName)).children(t.name),
                              h.p.class(css(web.toolDesc)).children(t.desc),
                            ),
                          h.div.class(css(web.toolRight)).children(
                            h.span.class(css(web.toolTokens)).children(String(t.tokens)),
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
                                'aria-label': `${t.name}, ${t.tokens} tokens${blocked ? ', not enough context left' : ''}`,
                                title: blocked
                                  ? 'Not enough context left. Switch another tool off first.'
                                  : undefined,
                              },
                            }),
                          ),
                        );
                    }),
                  )
              : h.p
                  .class(css(web.emptyDetail))
                  .children(
                    EMPTY_DETAIL_COPY[s.status] ?? 'Connect this server to bring its tools back.',
                  ),
          )
      : '',
  );
}

export function renderMcpAddForm(
  h: H,
  draft: string,
  draftHost: string,
  onEscape: (e: {
    readonly key: string;
  }) => typeof BlockMcpServersState.BlockMcpServersMessage.Type | undefined,
) {
  return h.form
    .key('add-form')
    .class(css(web.addForm))
    .attr('aria-label', 'Add a server')
    .on('submit', BlockMcpServersState.BlockMcpServersMessage.AddSubmit(), { preventDefault: true })
    .on('keydown', onEscape, { preventDefault: false })
    .children(
      h.div.class(css(web.fieldCol)).children(
        h.label.attr('for', 'mcp-new-name').class(css(web.fieldLabel)).children('Server name'),
        input(h, { className: css(web.nameInput) })
          .attr('id', 'mcp-new-name')
          .attr('autocomplete', 'off')
          .attr('placeholder', 'Lab results')
          .value(draft)
          .on('input', ({ value }) => BlockMcpServersState.BlockMcpServersMessage.Draft({ value }))
          .on(
            'keydown',
            ({ key }) => {
              let msg: typeof BlockMcpServersState.BlockMcpServersMessage.Type | undefined;
              if (key === 'Escape') {
                msg = BlockMcpServersState.BlockMcpServersMessage.AddClose();
              }
              return msg;
            },
            { preventDefault: false },
          ),
      ),
      h.div.class(css(web.fieldCol)).children(
        h.p.class(css(web.fieldLabel)).children('Where it runs'),
        h.div
          .attr('role', 'radiogroup')
          .attr('aria-label', 'Where it runs')
          .class(css(web.hostRow))
          .children(
            ['Hosted', 'On this computer'].map((v) => {
              const active = v === draftHost;
              return h.button
                .key(`host-${v}`)
                .attr('type', 'button')
                .attr('role', 'radio')
                .attr('aria-checked', active ? 'true' : 'false')
                .class(
                  css(
                    blockChromeWeb.buttonReset,
                    blockChromeWeb.interactive,
                    web.hostPill,
                    active && web.hostPillOn,
                  ),
                )
                .on('click', BlockMcpServersState.BlockMcpServersMessage.DraftHost({ value: v }))
                .children(v);
            }),
          ),
      ),
      h.div.class(css(web.formActions)).children(
        button(h, {
          variant: 'ghost',
          onPress: BlockMcpServersState.BlockMcpServersMessage.AddClose(),
          className: css(blockChrome.h9),
        }).children('Cancel'),
        button(h, {
          onPress: BlockMcpServersState.BlockMcpServersMessage.AddSubmit(),
          className: css(blockChrome.h9),
        })
          .attr('type', 'submit')
          .children('Connect server'),
      ),
    );
}
