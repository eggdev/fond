export type LatticeVariant = 'S1' | 'S2' | 'S3' | 'S4' | 'S5';
export type LensVariant = 'B1' | 'B2' | 'B3' | 'B4' | 'B5';
export type RingVariant = 'C1' | 'C2' | 'C3' | 'C4' | 'C5';
export type HelixVariant = 'G1' | 'G2' | 'G3' | 'G4' | 'G5';
export type MorphVariant = 'M1' | 'M2' | 'M3' | 'M4' | 'M5';
export type OrbVariant = LatticeVariant | LensVariant | RingVariant | HelixVariant | MorphVariant;

export type OrbFamily = 'lattice' | 'lens' | 'ring' | 'helix' | 'morph';

export const LATTICE_VARIANTS: ReadonlyArray<LatticeVariant> = ['S1', 'S2', 'S3', 'S4', 'S5'];
export const LENS_VARIANTS: ReadonlyArray<LensVariant> = ['B1', 'B2', 'B3', 'B4', 'B5'];
export const RING_VARIANTS: ReadonlyArray<RingVariant> = ['C1', 'C2', 'C3', 'C4', 'C5'];
export const HELIX_VARIANTS: ReadonlyArray<HelixVariant> = ['G1', 'G2', 'G3', 'G4', 'G5'];
export const MORPH_VARIANTS: ReadonlyArray<MorphVariant> = ['M1', 'M2', 'M3', 'M4', 'M5'];

export const ORB_TASKS: Readonly<globalThis.Record<OrbVariant, string>> = {
  S1: 'Thinking',
  S2: 'Processing',
  S3: 'Working',
  S4: 'Searching',
  S5: 'Finalizing',
  B1: 'Thinking',
  B2: 'Searching',
  B3: 'Generating',
  B4: 'Solving',
  B5: 'Routing',
  C1: 'Loading',
  C2: 'Listening',
  C3: 'Streaming',
  C4: 'Analyzing',
  C5: 'Compiling',
  G1: 'Processing',
  G2: 'Sequencing',
  G3: 'Uploading',
  G4: 'Syncing',
  G5: 'Idling',
  M1: 'Shaping',
  M2: 'Expanding',
  M3: 'Unfolding',
  M4: 'Transforming',
  M5: 'Dispersing',
};

export type OrbOptions = {
  readonly key?: string | undefined;
  readonly variant?: OrbVariant | undefined;
  /** Rendered edge length in px. The 28px geometry scales to fit. */
  readonly size?: number | undefined;
  /** Accessible label, and the status text when `pill` is set. */
  readonly label?: string | undefined;
  /** Wraps the orb and its label in a status pill. */
  readonly pill?: boolean | undefined;
  readonly className?: string | undefined;
};
