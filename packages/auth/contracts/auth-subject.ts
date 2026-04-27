export interface AuthSubject {
  readonly id: string;
  readonly kind: "service" | "system" | "user";
}
