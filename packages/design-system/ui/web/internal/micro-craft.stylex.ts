import { color, shadow, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** A touch screen has no pointer to follow, so the sticker sways by itself and the foil still catches the light. */
const swayKeyframes = stylex.keyframes({
  '0%': { transform: 'rotateY(-9deg) rotateX(3deg)' },
  '50%': { transform: 'rotateY(9deg) rotateX(-3deg)' },
  '100%': { transform: 'rotateY(-9deg) rotateX(3deg)' },
});

/** The band of light crosses the label, then rests. */
const shimmerKeyframes = stylex.keyframes({
  '0%': { backgroundPosition: '100% 0' },
  '70%': { backgroundPosition: '0% 0' },
  '100%': { backgroundPosition: '0% 0' },
});

const rim =
  'conic-gradient(from calc(var(--gx, 50) * 3.6deg) at 50% 50%, var(--success-fg), var(--warning-fg), var(--info-fg), var(--accent-text), var(--success-fg))';
const face = 'linear-gradient(135deg, var(--accent), var(--accent-text) 55%, var(--accent))';
const sheen =
  'linear-gradient(115deg, color-mix(in oklch, var(--warning-fg) 55%, transparent), color-mix(in oklch, var(--info-fg) 55%, transparent), color-mix(in oklch, var(--success-fg) 50%, transparent), color-mix(in oklch, var(--warning-fg) 55%, transparent))';
const glare =
  'radial-gradient(circle at calc(var(--gx, 50) * 1%) calc(var(--gy, 50) * 1%), color-mix(in oklch, var(--fg) 32%, transparent), transparent 55%)';

/**
 * What only the web draws or needs: focus rings, hover, 3D, blend modes,
 * gradients, masks and the media queries that quiet motion. The shared
 * styles keep what native can lay out too.
 */
export const microCraftWeb = stylex.create({
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  },
  pointerNone: {
    pointerEvents: 'none',
  },
  tabular: {
    fontVariantNumeric: 'tabular-nums',
  },
  interactive: {
    cursor: 'pointer',
    userSelect: 'none',
    touchAction: 'manipulation',
    borderWidth: 0,
    outlineStyle: 'solid',
    outlineWidth: 2,
    outlineOffset: -2,
    outlineColor: {
      default: 'transparent',
      ':focus-visible': color.focus,
    },
    transitionProperty: {
      default: 'background-color, color, outline-color',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
    backgroundColor: {
      default: color.surface,
      ':hover': { '@media (hover: hover)': color.hover },
    },
  },
  starSpring: {
    transitionProperty: {
      default: 'color, transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  starPressed: {
    transform: {
      default: 'scale(1.12)',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
  },

  holoStage: {
    perspective: 'calc(var(--spacing) * 175)',
    touchAction: 'pan-y',
    userSelect: 'none',
  },
  holoSway: {
    transformStyle: 'preserve-3d',
    animationName: {
      default: 'none',
      '@media (hover: none) and (prefers-reduced-motion: no-preference)': swayKeyframes,
    },
    animationDuration: '7s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  holoTilt: {
    transformStyle: 'preserve-3d',
    transform: {
      default: 'rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
    filter: 'drop-shadow(0 8px 12px color-mix(in oklch, var(--bg) 75%, transparent))',
    willChange: 'transform',
  },
  holoBody: {
    // The top-right corner is peeled off.
    clipPath: 'polygon(0 0, 61% 0, 100% 31%, 100% 100%, 0 100%)',
    backgroundImage: rim,
  },
  holoFace: {
    backgroundImage: face,
    boxShadow: 'inset 0 0 0 1px color-mix(in oklch, var(--fg) 25%, transparent)',
  },
  holoSheen: {
    mixBlendMode: 'soft-light',
    backgroundImage: sheen,
    backgroundSize: '300% 300%',
    backgroundPosition: {
      default: 'calc(var(--gx, 50) * 1%) calc(var(--gy, 50) * 1%)',
      '@media (prefers-reduced-motion: reduce)': '50% 50%',
    },
  },
  holoGlare: {
    mixBlendMode: 'overlay',
    backgroundImage: {
      default: glare,
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
  },
  holoDots: {
    color: color.fg,
  },
  holoFlap: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: '39%',
    height: '38%',
    pointerEvents: 'none',
    // The folded-back flap: the cut's two ends and the corner's mirror image across it.
    clipPath: 'polygon(0 0, 100% 81.6%, 22.6% 100%)',
    backgroundColor: color.fg,
    opacity: 0.9,
  },

  scrollViewport: {
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'thin',
    scrollbarColor: 'var(--line) transparent',
    outlineStyle: 'solid',
    outlineWidth: 2,
    outlineOffset: -2,
    outlineColor: {
      default: 'transparent',
      ':focus-visible': color.focus,
    },
    height: 'calc(var(--spacing) * 64)',
  },
  fadeTop: {
    top: 0,
    right: space[2],
    backgroundImage: 'linear-gradient(to bottom, var(--surface), transparent)',
    pointerEvents: 'none',
  },
  fadeBottom: {
    bottom: 0,
    right: space[2],
    backgroundImage: 'linear-gradient(to top, var(--surface), transparent)',
    pointerEvents: 'none',
  },

  slideRail: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: space[14],
    pointerEvents: 'none',
  },
  slideMover: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    pointerEvents: 'none',
    willChange: 'transform',
  },
  slideSettle: {
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  slideHandle: {
    pointerEvents: 'auto',
    cursor: 'grab',
    touchAction: 'pan-y',
    userSelect: 'none',
    outlineStyle: 'none',
    boxShadow: {
      default: 'none',
      ':focus-visible': shadow.ringOffset,
    },
  },
  slideGrabbing: {
    cursor: 'grabbing',
  },
  slideDisabled: {
    cursor: 'not-allowed',
    opacity: 0.5,
  },
  slideText: {
    pointerEvents: 'none',
    userSelect: 'none',
    whiteSpace: 'nowrap',
  },
  slideShimmer: {
    color: {
      default: 'transparent',
      '@media (prefers-reduced-motion: reduce)': color.fgMuted,
    },
    backgroundImage: {
      default:
        'linear-gradient(90deg, var(--fg-muted) 0%, var(--fg-muted) 38%, var(--fg) 50%, var(--fg-muted) 62%, var(--fg-muted) 100%)',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    backgroundSize: '250% 100%',
    backgroundClip: 'text',
    animationName: {
      default: shimmerKeyframes,
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '2.4s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
});
