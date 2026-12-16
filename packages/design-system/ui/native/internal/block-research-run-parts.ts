import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockResearchRunData from '@repo/design-system/ui/block-research-run-data';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function nativeSourceTile<M>(h: ThemedH<M>, n: number, active: boolean, ringColor: string) {
  const s = BlockResearchRunData.SOURCES[n - 1] ?? BlockResearchRunData.SOURCES[0];
  const color = s === undefined ? '#51a2ff' : AgentKit.toneColors[s.tone].solid;
  return h.view
    .style({
      width: 20,
      height: 20,
      borderRadius: 5,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: nativeColor(color),
      borderWidth: active ? 1 : 0,
      borderColor: ringColor,
    })
    .children(
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 11,
          fontWeight: '600',
          color: nativeColor(AgentKit.tileInk),
        })
        .children(String(n)),
    );
}
