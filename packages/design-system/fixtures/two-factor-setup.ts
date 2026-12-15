import type { TwoFactorQr } from '@repo/design-system/ui/block-two-factor-setup-options';

/** A sample two-factor setup for the gallery and its tests: Fernhill's setup key and its QR code. */
export const SECRET = 'FHLC 7Q2M WX4K RZTA';
/** The one code the gallery's stand-in server accepts. */
export const SAMPLE_CODE = '482913';

function seeded(seed: string): () => number {
  let state = 0x81_1c_9d_c5;
  for (let i = 0; i < seed.length; i += 1) {
    state ^= seed.codePointAt(i) ?? 0;
    state = Math.imul(state, 0x01_00_01_93);
  }
  return () => {
    state = Math.trunc(state + 0x6d_2b_79_f5);
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export const BACKUP_CODES: ReadonlyArray<string> = (() => {
  const rand = seeded(`${SECRET}-backup`);
  const pick = () => ALPHABET[Math.floor(rand() * ALPHABET.length)] ?? 'a';
  return globalThis.Array.from(
    { length: 10 },
    () =>
      `${globalThis.Array.from({ length: 4 }, pick).join('')}-${globalThis.Array.from({ length: 4 }, pick).join('')}`,
  );
})();

/** The QR code of the setup URI (version 5, level M). */
const QR_SIZE = 37;
const QR_PATH =
  'M0 0h7v1h-7zM8 0h3v1h-3zM13 0h1v1h-1zM16 0h1v1h-1zM18 0h1v1h-1zM25 0h3v1h-3zM30 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM10 1h2v1h-2zM13 1h1v1h-1zM15 1h1v1h-1zM19 1h2v1h-2zM30 1h1v1h-1zM36 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM8 2h1v1h-1zM10 2h1v1h-1zM13 2h4v1h-4zM18 2h2v1h-2zM21 2h1v1h-1zM23 2h3v1h-3zM27 2h1v1h-1zM30 2h1v1h-1zM32 2h3v1h-3zM36 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM10 3h6v1h-6zM17 3h1v1h-1zM19 3h3v1h-3zM25 3h1v1h-1zM28 3h1v1h-1zM30 3h1v1h-1zM32 3h3v1h-3zM36 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM8 4h4v1h-4zM14 4h2v1h-2zM18 4h2v1h-2zM21 4h1v1h-1zM25 4h4v1h-4zM30 4h1v1h-1zM32 4h3v1h-3zM36 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM10 5h1v1h-1zM12 5h4v1h-4zM17 5h2v1h-2zM23 5h3v1h-3zM30 5h1v1h-1zM36 5h1v1h-1zM0 6h7v1h-7zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h1v1h-1zM24 6h1v1h-1zM26 6h1v1h-1zM28 6h1v1h-1zM30 6h7v1h-7zM12 7h1v1h-1zM15 7h2v1h-2zM19 7h2v1h-2zM22 7h4v1h-4zM27 7h2v1h-2zM0 8h1v1h-1zM3 8h3v1h-3zM7 8h4v1h-4zM16 8h2v1h-2zM19 8h1v1h-1zM23 8h1v1h-1zM25 8h2v1h-2zM29 8h1v1h-1zM32 8h1v1h-1zM34 8h3v1h-3zM1 9h3v1h-3zM5 9h1v1h-1zM7 9h3v1h-3zM11 9h2v1h-2zM14 9h1v1h-1zM18 9h2v1h-2zM21 9h3v1h-3zM27 9h3v1h-3zM32 9h4v1h-4zM2 10h1v1h-1zM4 10h1v1h-1zM6 10h2v1h-2zM11 10h1v1h-1zM13 10h2v1h-2zM17 10h1v1h-1zM20 10h1v1h-1zM22 10h2v1h-2zM27 10h1v1h-1zM31 10h1v1h-1zM36 10h1v1h-1zM0 11h2v1h-2zM7 11h2v1h-2zM10 11h1v1h-1zM12 11h1v1h-1zM15 11h1v1h-1zM17 11h1v1h-1zM19 11h2v1h-2zM24 11h1v1h-1zM26 11h1v1h-1zM28 11h1v1h-1zM33 11h4v1h-4zM4 12h4v1h-4zM12 12h1v1h-1zM16 12h1v1h-1zM18 12h1v1h-1zM23 12h1v1h-1zM28 12h4v1h-4zM36 12h1v1h-1zM0 13h1v1h-1zM2 13h3v1h-3zM7 13h1v1h-1zM9 13h1v1h-1zM11 13h2v1h-2zM14 13h5v1h-5zM22 13h4v1h-4zM27 13h1v1h-1zM31 13h2v1h-2zM2 14h2v1h-2zM6 14h1v1h-1zM8 14h4v1h-4zM13 14h1v1h-1zM15 14h1v1h-1zM19 14h3v1h-3zM24 14h1v1h-1zM27 14h10v1h-10zM1 15h1v1h-1zM7 15h4v1h-4zM12 15h1v1h-1zM15 15h2v1h-2zM18 15h1v1h-1zM26 15h1v1h-1zM28 15h2v1h-2zM33 15h2v1h-2zM0 16h2v1h-2zM5 16h2v1h-2zM10 16h1v1h-1zM12 16h1v1h-1zM15 16h2v1h-2zM19 16h2v1h-2zM22 16h1v1h-1zM27 16h2v1h-2zM30 16h1v1h-1zM32 16h5v1h-5zM0 17h1v1h-1zM3 17h3v1h-3zM7 17h4v1h-4zM13 17h1v1h-1zM16 17h1v1h-1zM18 17h3v1h-3zM26 17h1v1h-1zM30 17h2v1h-2zM33 17h2v1h-2zM1 18h2v1h-2zM6 18h2v1h-2zM9 18h3v1h-3zM15 18h1v1h-1zM19 18h3v1h-3zM23 18h1v1h-1zM26 18h2v1h-2zM31 18h4v1h-4zM36 18h1v1h-1zM1 19h5v1h-5zM7 19h1v1h-1zM10 19h1v1h-1zM12 19h3v1h-3zM18 19h1v1h-1zM20 19h1v1h-1zM22 19h1v1h-1zM24 19h6v1h-6zM35 19h1v1h-1zM1 20h2v1h-2zM4 20h4v1h-4zM9 20h4v1h-4zM14 20h2v1h-2zM17 20h1v1h-1zM19 20h1v1h-1zM21 20h1v1h-1zM23 20h2v1h-2zM26 20h2v1h-2zM29 20h2v1h-2zM32 20h1v1h-1zM35 20h1v1h-1zM2 21h2v1h-2zM9 21h1v1h-1zM13 21h3v1h-3zM17 21h3v1h-3zM22 21h2v1h-2zM25 21h3v1h-3zM29 21h1v1h-1zM32 21h1v1h-1zM34 21h2v1h-2zM0 22h1v1h-1zM3 22h2v1h-2zM6 22h1v1h-1zM10 22h1v1h-1zM13 22h1v1h-1zM15 22h3v1h-3zM23 22h5v1h-5zM29 22h2v1h-2zM32 22h1v1h-1zM36 22h1v1h-1zM0 23h2v1h-2zM7 23h1v1h-1zM12 23h1v1h-1zM14 23h2v1h-2zM17 23h2v1h-2zM22 23h2v1h-2zM30 23h1v1h-1zM32 23h3v1h-3zM1 24h1v1h-1zM4 24h4v1h-4zM9 24h1v1h-1zM13 24h1v1h-1zM16 24h4v1h-4zM22 24h1v1h-1zM24 24h2v1h-2zM27 24h1v1h-1zM29 24h4v1h-4zM35 24h2v1h-2zM0 25h6v1h-6zM7 25h6v1h-6zM14 25h1v1h-1zM16 25h1v1h-1zM18 25h1v1h-1zM22 25h2v1h-2zM28 25h2v1h-2zM32 25h3v1h-3zM0 26h4v1h-4zM6 26h2v1h-2zM11 26h3v1h-3zM16 26h7v1h-7zM24 26h1v1h-1zM26 26h2v1h-2zM29 26h3v1h-3zM34 26h3v1h-3zM0 27h1v1h-1zM2 27h3v1h-3zM9 27h2v1h-2zM14 27h2v1h-2zM22 27h2v1h-2zM26 27h1v1h-1zM30 27h1v1h-1zM33 27h3v1h-3zM0 28h1v1h-1zM2 28h2v1h-2zM5 28h3v1h-3zM10 28h5v1h-5zM16 28h1v1h-1zM20 28h1v1h-1zM22 28h4v1h-4zM28 28h6v1h-6zM8 29h1v1h-1zM10 29h1v1h-1zM12 29h1v1h-1zM14 29h3v1h-3zM18 29h5v1h-5zM27 29h2v1h-2zM32 29h4v1h-4zM0 30h7v1h-7zM8 30h2v1h-2zM13 30h1v1h-1zM15 30h1v1h-1zM19 30h3v1h-3zM23 30h1v1h-1zM25 30h1v1h-1zM28 30h1v1h-1zM30 30h1v1h-1zM32 30h1v1h-1zM34 30h1v1h-1zM36 30h1v1h-1zM0 31h1v1h-1zM6 31h1v1h-1zM8 31h1v1h-1zM10 31h2v1h-2zM13 31h1v1h-1zM16 31h5v1h-5zM22 31h1v1h-1zM24 31h5v1h-5zM32 31h2v1h-2zM35 31h2v1h-2zM0 32h1v1h-1zM2 32h3v1h-3zM6 32h1v1h-1zM8 32h1v1h-1zM12 32h3v1h-3zM21 32h1v1h-1zM23 32h10v1h-10zM35 32h2v1h-2zM0 33h1v1h-1zM2 33h3v1h-3zM6 33h1v1h-1zM8 33h1v1h-1zM10 33h1v1h-1zM14 33h1v1h-1zM16 33h4v1h-4zM22 33h6v1h-6zM29 33h2v1h-2zM33 33h2v1h-2zM36 33h1v1h-1zM0 34h1v1h-1zM2 34h3v1h-3zM6 34h1v1h-1zM9 34h2v1h-2zM14 34h3v1h-3zM20 34h4v1h-4zM26 34h1v1h-1zM28 34h2v1h-2zM31 34h4v1h-4zM36 34h1v1h-1zM0 35h1v1h-1zM6 35h1v1h-1zM9 35h1v1h-1zM11 35h1v1h-1zM16 35h2v1h-2zM19 35h2v1h-2zM23 35h2v1h-2zM28 35h3v1h-3zM33 35h4v1h-4zM0 36h7v1h-7zM8 36h1v1h-1zM10 36h1v1h-1zM14 36h3v1h-3zM19 36h1v1h-1zM23 36h2v1h-2zM28 36h2v1h-2zM32 36h3v1h-3zM36 36h1v1h-1z';

export const TWO_FACTOR_QR: TwoFactorQr = { path: QR_PATH, size: QR_SIZE };
export const CODES_HEADING = 'Fernhill backup codes';
export const CODES_FILE_NAME = 'fernhill-backup-codes.txt';
