export interface Session {
  readonly id: string;
  readonly expiresAt?: string;
  readonly issuedAt: string;
}
