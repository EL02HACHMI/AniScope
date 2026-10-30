/**
 * Browser-local personal import profile. The server reduces an OAuth import to
 * a small profile; this module stores it in localStorage and reuses it for the
 * time-decayed personal-fit signal. Nothing leaves the browser.
 */

export type PersonalSource = "anilist" | "myanimelist";

export interface ImportedEntry {
  title: string;
  score: number;
  genres: string[];
}

export interface StoredProfile {
  source: PersonalSource;
  username: string;
  ratedCount: number;
  genres: Array<{ genre: string; count: number }>;
  entries: ImportedEntry[];
}

const STORAGE_KEY = "aniscope.personal-profile.v1";

export function loadStoredProfile(): StoredProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredProfile;
    if (
      !parsed ||
      (parsed.source !== "anilist" && parsed.source !== "myanimelist") ||
      !Array.isArray(parsed.entries)
    )
      return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredProfile(profile: StoredProfile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    /* storage full or unavailable; import still worked this session */
  }
}

export function clearStoredProfile() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
