import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ProfileId } from "./types";

const PROFILE_KEY = "fond_active_profile_v2";
const LEGACY_VOTER_KEY = "fond_active_voter_v1";
const API_ORIGIN_KEY = "fond_api_origin_override_v1";

export async function loadStoredProfileId(): Promise<ProfileId | null> {
  try {
    const value = await AsyncStorage.getItem(PROFILE_KEY);
    if (value && value.trim().length > 0) {
      return value.trim();
    }

    // Seamlessly migrate legacy owner selection only; new or other devices go through Profile Picker
    const legacy = await AsyncStorage.getItem(LEGACY_VOTER_KEY);
    if (legacy === "brendan") {
      await AsyncStorage.setItem(PROFILE_KEY, "brendan");
      return "brendan";
    }
  } catch {
    // Fall back to profile picker when storage is unavailable
  }
  return null;
}

export async function saveStoredProfileId(profileId: ProfileId | null): Promise<void> {
  try {
    if (!profileId || !profileId.trim()) {
      await AsyncStorage.removeItem(PROFILE_KEY);
    } else {
      await AsyncStorage.setItem(PROFILE_KEY, profileId.trim());
    }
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
