import type { AuthSubject } from "@repo/auth/contracts/auth-subject";

export interface Actor {
  readonly id: string;
  readonly kind: "anonymous" | "service" | "system" | "user";
  readonly subject?: AuthSubject;
}
