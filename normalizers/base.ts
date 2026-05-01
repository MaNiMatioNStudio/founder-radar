import type { RawProfileData } from "../collectors/base";

export interface NormalizedCandidate {
  handle: string;
  displayName: string;
  bio?: string;
  profileUrl?: string;
  avatarUrl?: string;
  location?: string;
  source: string;
  features: Record<string, string | number | boolean>;
}

export interface Normalizer {
  source: string;
  normalize(raw: RawProfileData): NormalizedCandidate | null;
}
