import type { ApiRoute } from "@/contracts/api-route";
import { sessionWhoamiRoute } from "@/routes/session-whoami-route";

export const apiRoutes: readonly ApiRoute[] = [sessionWhoamiRoute];
