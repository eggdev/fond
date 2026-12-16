export const DOMAIN_RESOLVERS = 12;
export const DOMAIN_PROBES = 4;
export const DOMAIN_PROBE_MS = 450;

const DOMAIN_A_VALUE = '198.51.100.24';
const DOMAIN_CNAME_VALUE = 'edge.fernhill-sites.example';
export const DEMO_DOMAIN = 'book.harbourclinic.example';
export const DEMO_DOMAIN_TOKEN = 'demo1ac0ffee41';

type DnsStatus = 'valid' | 'misconfigured' | 'missing';

export type DnsFinding = {
  readonly status: DnsStatus;
  readonly note: string;
};

export type DnsPass = {
  readonly resolvers: number;
  readonly findings: readonly [DnsFinding, DnsFinding, DnsFinding];
};

const MATCH_ALL: DnsFinding = { status: 'valid', note: 'Matches in all regions.' };

/** What each successive check finds. The last pass repeats for every check after it. */
const DOMAIN_PASSES: ReadonlyArray<DnsPass> = [
  {
    resolvers: 4,
    findings: [
      {
        status: 'misconfigured',
        note: `Found 203.0.113.9. Change the A record to ${DOMAIN_A_VALUE}.`,
      },
      { status: 'missing', note: 'No CNAME record for www yet. Add it at your DNS host.' },
      MATCH_ALL,
    ],
  },
  {
    resolvers: 8,
    findings: [
      { status: 'valid', note: 'Matches in 8 of 12 regions.' },
      {
        status: 'misconfigured',
        note: `Found cname.old-host.example. Point the CNAME at ${DOMAIN_CNAME_VALUE}.`,
      },
      MATCH_ALL,
    ],
  },
  { resolvers: DOMAIN_RESOLVERS, findings: [MATCH_ALL, MATCH_ALL, MATCH_ALL] },
];

export const domainPassAt = (n: number): DnsPass => {
  const pass = DOMAIN_PASSES[Math.min(n, DOMAIN_PASSES.length - 1)] ?? DOMAIN_PASSES[0];
  if (pass === undefined) {
    throw new Error('Missing domain pass');
  }
  return pass;
};

export const domainNeedFix = (pass: DnsPass): number =>
  pass.findings.filter((f) => f.status !== 'valid').length;

export const domainRecordsFor = (token: string) =>
  [
    { type: 'A', name: '@', value: DOMAIN_A_VALUE },
    { type: 'CNAME', name: 'www', value: DOMAIN_CNAME_VALUE },
    { type: 'TXT', name: '_fernhill', value: `fernhill-verify=${token}` },
  ] as const;

/** Strips a pasted scheme, path and spaces; returns the lower-cased host. */
export const normaliseDomain = (text: string): string =>
  text
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//u, '')
    .replace(/[/?#].*$/u, '');

export const DOMAIN_HOST_RE = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/u;

const K = [
  0x42_8a_2f_98, 0x71_37_44_91, 0xb5_c0_fb_cf, 0xe9_b5_db_a5, 0x39_56_c2_5b, 0x59_f1_11_f1,
  0x92_3f_82_a4, 0xab_1c_5e_d5, 0xd8_07_aa_98, 0x12_83_5b_01, 0x24_31_85_be, 0x55_0c_7d_c3,
  0x72_be_5d_74, 0x80_de_b1_fe, 0x9b_dc_06_a7, 0xc1_9b_f1_74, 0xe4_9b_69_c1, 0xef_be_47_86,
  0x0f_c1_9d_c6, 0x24_0c_a1_cc, 0x2d_e9_2c_6f, 0x4a_74_84_aa, 0x5c_b0_a9_dc, 0x76_f9_88_da,
  0x98_3e_51_52, 0xa8_31_c6_6d, 0xb0_03_27_c8, 0xbf_59_7f_c7, 0xc6_e0_0b_f3, 0xd5_a7_91_47,
  0x06_ca_63_51, 0x14_29_29_67, 0x27_b7_0a_85, 0x2e_1b_21_38, 0x4d_2c_6d_fc, 0x53_38_0d_13,
  0x65_0a_73_54, 0x76_6a_0a_bb, 0x81_c2_c9_2e, 0x92_72_2c_85, 0xa2_bf_e8_a1, 0xa8_1a_66_4b,
  0xc2_4b_8b_70, 0xc7_6c_51_a3, 0xd1_92_e8_19, 0xd6_99_06_24, 0xf4_0e_35_85, 0x10_6a_a0_70,
  0x19_a4_c1_16, 0x1e_37_6c_08, 0x27_48_77_4c, 0x34_b0_bc_b5, 0x39_1c_0c_b3, 0x4e_d8_aa_4a,
  0x5b_9c_ca_4f, 0x68_2e_6f_f3, 0x74_8f_82_ee, 0x78_a5_63_6f, 0x84_c8_78_14, 0x8c_c7_02_08,
  0x90_be_ff_fa, 0xa4_50_6c_eb, 0xbe_f9_a3_f7, 0xc6_71_78_f2,
] as const;

const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

function sha256Schedule(view: DataView, w: Uint32Array, offset: number): void {
  for (let i = 0; i < 16; i++) {
    w[i] = view.getUint32(offset + i * 4, false);
  }
  for (let i = 16; i < 64; i++) {
    const w15 = w[i - 15] ?? 0;
    const w2 = w[i - 2] ?? 0;
    const w16 = w[i - 16] ?? 0;
    const w7 = w[i - 7] ?? 0;
    const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3);
    const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10);
    w[i] = (w16 + s0 + w7 + s1) >>> 0;
  }
}

function sha256Block(H: number[], view: DataView, w: Uint32Array, offset: number): void {
  sha256Schedule(view, w, offset);
  let [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0] = H;
  for (let i = 0; i < 64; i++) {
    const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
    const ch = (e & f) ^ (~e & g);
    const temp1 = (h + S1 + ch + (K[i] ?? 0) + (w[i] ?? 0)) >>> 0;
    const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
    const maj = (a & b) ^ (a & c) ^ (b & c);
    const temp2 = (S0 + maj) >>> 0;
    h = g;
    g = f;
    f = e;
    e = (d + temp1) >>> 0;
    d = c;
    c = b;
    b = a;
    a = (temp1 + temp2) >>> 0;
  }
  H[0] = ((H[0] ?? 0) + a) >>> 0;
  H[1] = ((H[1] ?? 0) + b) >>> 0;
  H[2] = ((H[2] ?? 0) + c) >>> 0;
  H[3] = ((H[3] ?? 0) + d) >>> 0;
  H[4] = ((H[4] ?? 0) + e) >>> 0;
  H[5] = ((H[5] ?? 0) + f) >>> 0;
  H[6] = ((H[6] ?? 0) + g) >>> 0;
  H[7] = ((H[7] ?? 0) + h) >>> 0;
}

/** Pure-TS SHA-256 hex digest (works identically on web, node, bun, and React Native). */
export function sha256HexSync(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x1_00_00_00_00), false);

  const H = [
    0x6a_09_e6_67, 0xbb_67_ae_85, 0x3c_6e_f3_72, 0xa5_4f_f5_3a, 0x51_0e_52_7f, 0x9b_05_68_8c,
    0x1f_83_d9_ab, 0x5b_e0_cd_19,
  ];
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    sha256Block(H, view, w, offset);
  }

  return H.map((x) => x.toString(16).padStart(8, '0')).join('');
}
