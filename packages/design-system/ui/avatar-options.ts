export type StatusType = 'online' | 'offline' | 'busy' | 'away' | 'idle';
export type StatusIndicatorOptions = {
  readonly status: StatusType;
  readonly showLabel?: boolean;
  readonly size?: 'sm' | 'md' | 'lg';
  readonly pulse?: boolean;
  readonly className?: string;
};
export type AvatarStatusOptions = { readonly status: StatusType; readonly className?: string };
/** Image source shared by the web and native Avatar parts. */
export type AvatarSource = {
  readonly src?: string | undefined;
  readonly srcSet?: string | undefined;
  readonly sizes?: string | undefined;
  readonly crossOrigin?: 'anonymous' | 'use-credentials' | undefined;
  readonly referrerPolicy?: string | undefined;
};
export type AvatarPartOptions = {
  readonly className?: string | undefined;
};
export type AvatarImageOptions = {
  readonly alt?: string | undefined;
} & AvatarPartOptions;
export type AvatarImageLoadingStatus = 'loading' | 'loaded' | 'error';
export type AvatarParts<Root, Image, Fallback> = {
  readonly status: AvatarImageLoadingStatus;
  readonly root: (options?: AvatarPartOptions) => Root;
  readonly image: (options?: AvatarImageOptions) => Image | undefined;
  readonly fallback: (options?: AvatarPartOptions) => Fallback | undefined;
};
export type AvatarOptions<Root, Image, Fallback, Content> = {
  readonly key?: string | undefined;
  readonly fallbackDelay?: number | undefined;
  readonly view: (parts: AvatarParts<Root, Image, Fallback>) => Content;
} & AvatarSource;
