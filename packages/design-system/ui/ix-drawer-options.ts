export type IxDrawerSide = 'left' | 'right';
export type IxDrawerContainer = 'viewport' | 'parent';

export type IxDrawerOptions<Message, Content = unknown> = {
  readonly key?: string | undefined;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => Message | undefined;
  readonly side?: IxDrawerSide | undefined;
  readonly width?: number | undefined;
  readonly container?: IxDrawerContainer | undefined;
  readonly dismissOnScrimClick?: boolean | undefined;
  readonly title: string;
  readonly description?: string | undefined;
  readonly closeLabel?: string | undefined;
  readonly footer?: Content | undefined;
  readonly children?: Content | undefined;
  readonly className?: string | undefined;
};
