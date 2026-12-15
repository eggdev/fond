import AsyncStorage from "@react-native-async-storage/async-storage";
import type { VoterId } from "./types";

const VOTER_KEY = "fond_active_voter_v1";
const API_ORIGIN_KEY = "fond_api_origin_override_v1";

export async function loadStoredVoter(): Promise<VoterId> {
  try {
    const value = await AsyncStorage.getItem(VOTER_KEY);
    if (value === "brendan" || value === "wife") {
      return value;
    }
  } catch {
    // Fall back to default voter when storage is unavailable
  }
  return "brendan";
}

export async function saveStoredVoter(voter: VoterId): Promise<void> {
  try {
    await AsyncStorage.setItem(VOTER_KEY, voter);
  } catch {
    // Non-fatal persistence error
  }
}

export async function loadStoredApiOrigin(): Promise<string | null> {
  try {
    const value = await AsyncStorage.getItem(API_ORIGIN_KEY);
    if (value && value.trim().length > 0) {
      return value.trim().replace(/\/+$/, "");
    }
  } catch {
    // Ignore read errors
  }
  return null;
}

export async function saveStoredApiOrigin(origin: string | null): Promise<void> {
  try {
    if (!origin || !origin.trim()) {
      await AsyncStorage.removeItem(API_ORIGIN_KEY);
    } else {
      await AsyncStorage.setItem(API_ORIGIN_KEY, origin.trim().replace(/\/+$/, ""));
    }
  } catch {
    // Non-fatal persistence error
  }
}
