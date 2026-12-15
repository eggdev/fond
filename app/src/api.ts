import Constants from "expo-constants";
import type {
  Ballot,
  BallotVotePayload,
  BlueprintSummary,
  CheckinPayload,
  CheckinResponse,
  CravingResponse,
  FinalizeResponse,
  GroceryCheckResponse,
  HealthResponse,
  LiftPayload,
  LiftResponse,
  PantryIntakeResponse,
  PantrySnapshot,
  ProfileDeleteResponse,
  ProfileId,
  ProfileMutationPayload,
  ProfileMutationResponse,
  ProfilesResponse,
  ProgramPayload,
  Recipe,
  RecipesResponse,
} from "./types";

export const TAILNET_API_ORIGIN = "https://dev-hub.taild8ff28.ts.net:8449";
export const LOCAL_API_ORIGIN = "http://127.0.0.1:8765";

export const TAILSCALE_UNREACHABLE_HINT =
  "Cannot reach Fond over Tailscale. Open the Tailscale app on this device and confirm it is connected (if your node key expired, tap Reauthenticate), or update the server URL in Settings.";

export function getDefaultApiOrigin(): string {
  const extra = Constants.expoConfig?.extra as { apiOrigin?: string } | undefined;
  const fromExtra = extra?.apiOrigin?.trim();
  if (fromExtra) {
    return fromExtra.replace(/\/+$/, "");
  }
  const fromEnv =
    typeof process !== "undefined" ? process.env.EXPO_PUBLIC_API_ORIGIN?.trim() : undefined;
  if (fromEnv) {
    return fromEnv.replace(/\/+$/, "");
  }
  return TAILNET_API_ORIGIN;
}

export function normalizeOrigin(raw: string): string {
  return raw.trim().replace(/\/+$/, "");
}

export class ApiError extends Error {
  readonly status?: number;
  readonly isNetworkError: boolean;

  constructor(message: string, opts?: { status?: number; isNetworkError?: boolean }) {
    super(message);
    this.name = "ApiError";
    this.status = opts?.status;
    this.isNetworkError = Boolean(opts?.isNetworkError);
  }
}

export interface BlueprintApiClient {
  readonly origin: string;
  health(): Promise<HealthResponse>;
  getProfiles(): Promise<ProfilesResponse>;
  createProfile(
    payload: ProfileMutationPayload & { name: string }
  ): Promise<ProfileMutationResponse>;
  updateProfile(
    id: ProfileId,
    payload: ProfileMutationPayload
  ): Promise<ProfileMutationResponse>;
  deleteProfile(id: ProfileId): Promise<ProfileDeleteResponse>;
  getBlueprint(profileId: ProfileId, date?: string): Promise<BlueprintSummary>;
  postCheckin(payload: CheckinPayload): Promise<BlueprintSummary>;
  getProgram(profileId: ProfileId): Promise<ProgramPayload>;
  postLift(payload: LiftPayload): Promise<LiftResponse>;
  getBallot(start?: string): Promise<Ballot>;
  draftBallot(payload: { start?: string; force: boolean }): Promise<Ballot>;
  voteBallot(start: string, payload: BallotVotePayload): Promise<Ballot>;
  postCraving(
    start: string,
    payload: {
      member: string;
      text: string;
      date?: string;
      meal?: string;
      apply_recipe_id?: string;
    }
  ): Promise<CravingResponse>;
  finalizeBallot(start: string): Promise<FinalizeResponse>;
  toggleGroceryCheck(
    start: string,
    payload: { item: string; checked: boolean }
  ): Promise<GroceryCheckResponse>;
  getRecipes(params?: {
    q?: string;
    meal?: string;
    protein?: string;
    max_minutes?: number;
  }): Promise<Recipe[]>;
  getPantry(): Promise<PantrySnapshot>;
  postPantryIntake(payload: {
    text: string;
    apply: boolean;
    storage?: string;
  }): Promise<PantryIntakeResponse>;
}

const REQUEST_TIMEOUT_MS = 15_000;

function extractBallot(res: Ballot | { ballot?: Ballot }): Ballot {
  if ("ballot" in res && res.ballot) {
    return res.ballot;
  }
  return res as Ballot;
}

export function createBlueprintApi(rawOrigin: string): BlueprintApiClient {
  const origin = normalizeOrigin(rawOrigin);

  async function request<T>(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    path: string,
    body?: unknown,
    opts?: { profileId?: string | null }
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    const url = `${origin}${path}`;

    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
      };
      if (body !== undefined) {
        headers["Content-Type"] = "application/json";
      }
      if (opts?.profileId) {
        headers["X-Fond-Profile"] = opts.profileId;
      }

      const response = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const text = await response.text();
      let parsed: unknown = null;
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = { raw: text };
        }
      }

      if (!response.ok) {
        const obj = parsed as { error?: string; detail?: string; message?: string } | null;
        const msg =
          obj?.error || obj?.detail || obj?.message || `Server returned HTTP ${response.status}`;
        throw new ApiError(msg, { status: response.status });
      }

      return parsed as T;
    } catch (err) {
      if (err instanceof ApiError) {
        throw err;
      }
      const isTailnet = origin.includes(".ts.net");
      const hint = isTailnet
        ? TAILSCALE_UNREACHABLE_HINT
        : `Cannot reach Fond server at ${origin}. Check that the Blueprint server is running or update the server URL in Settings.`;

      if (err instanceof Error && err.name === "AbortError") {
        throw new ApiError(`Request timed out after 15s. ${hint}`, { isNetworkError: true });
      }
      throw new ApiError(hint, { isNetworkError: true });
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    origin,
    health: () => request<HealthResponse>("GET", "/api/health"),
    getProfiles: () => request<ProfilesResponse>("GET", "/api/profiles"),
    createProfile: (payload) =>
      request<ProfileMutationResponse>("POST", "/api/profiles", payload),
    updateProfile: (id, payload) =>
      request<ProfileMutationResponse>(
        "POST",
        `/api/profiles/${encodeURIComponent(id)}`,
        payload,
        { profileId: id }
      ),
    deleteProfile: (id) =>
      request<ProfileDeleteResponse>(
        "DELETE",
        `/api/profiles/${encodeURIComponent(id)}`
      ),
    getBlueprint: (profileId: ProfileId, date?: string) => {
      const search = new URLSearchParams();
      if (profileId) search.set("profile", profileId);
      if (date) search.set("date", date);
      const qs = search.toString();
      return request<BlueprintSummary>(
        "GET",
        `/api/blueprint${qs ? `?${qs}` : ""}`,
        undefined,
        { profileId }
      );
    },
    postCheckin: async (payload: CheckinPayload) => {
      const qs = payload.profile_id
        ? `?profile=${encodeURIComponent(payload.profile_id)}`
        : "";
      const res = await request<CheckinResponse | BlueprintSummary>(
        "POST",
        `/api/checkins${qs}`,
        payload,
        { profileId: payload.profile_id }
      );
      if (res && "blueprint" in res && res.blueprint) {
        return res.blueprint;
      }
      return res as BlueprintSummary;
    },
    getProgram: (profileId: ProfileId) => {
      const qs = profileId ? `?profile=${encodeURIComponent(profileId)}` : "";
      return request<ProgramPayload>("GET", `/api/program${qs}`, undefined, { profileId });
    },
    postLift: (payload: LiftPayload) => {
      const qs = payload.profile_id
        ? `?profile=${encodeURIComponent(payload.profile_id)}`
        : "";
      return request<LiftResponse>("POST", `/api/lifts${qs}`, payload, {
        profileId: payload.profile_id,
      });
    },
    getBallot: (start?: string) => {
      const qs = start ? `?start=${encodeURIComponent(start)}` : "";
      return request<Ballot>("GET", `/api/ballot${qs}`);
    },
    draftBallot: async (payload) => {
      const res = await request<Ballot | { ballot?: Ballot }>("POST", "/api/ballot/draft", payload);
      return extractBallot(res);
    },
    voteBallot: async (start, payload) => {
      const res = await request<Ballot | { ballot?: Ballot }>(
        "POST",
        `/api/ballot/${encodeURIComponent(start)}/vote`,
        payload,
        { profileId: payload.member }
      );
      return extractBallot(res);
    },
    postCraving: (start, payload) =>
      request<CravingResponse>(
        "POST",
        `/api/ballot/${encodeURIComponent(start)}/craving`,
        payload,
        { profileId: payload.member }
      ),
    finalizeBallot: (start) =>
      request<FinalizeResponse>("POST", `/api/ballot/${encodeURIComponent(start)}/finalize`, {}),
    toggleGroceryCheck: (start, payload) =>
      request<GroceryCheckResponse>(
        "POST",
        `/api/ballot/${encodeURIComponent(start)}/grocery-check`,
        payload
      ),
    getRecipes: async (params) => {
      const search = new URLSearchParams();
      if (params?.q) search.set("q", params.q);
      if (params?.meal) search.set("meal", params.meal);
      if (params?.protein) search.set("protein", params.protein);
      if (params?.max_minutes != null) search.set("max_minutes", String(params.max_minutes));
      const qs = search.toString();
      const res = await request<RecipesResponse | Recipe[]>(
        "GET",
        `/api/recipes${qs ? `?${qs}` : ""}`
      );
      if (Array.isArray(res)) return res;
      return Array.isArray(res?.recipes) ? res.recipes : [];
    },
    getPantry: () => request<PantrySnapshot>("GET", "/api/pantry"),
    postPantryIntake: (payload) =>
      request<PantryIntakeResponse>("POST", "/api/pantry/intake", payload),
  };
}
